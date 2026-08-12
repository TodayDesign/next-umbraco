-- Seeds content gating: the Umbraco member groups, and the Public Access entry that restricts
-- the Clinical Archive section to one of them.
--
-- WHY THIS IS SEPARATE FROM engage-personalisation.sql
-- That script configures PERSONALISATION — which variant of a document a visitor sees, decided by
-- Engage, degrading to the default when it cannot tell. This one configures AUTHORISATION —
-- whether they may see the document at all, decided by Umbraco's Public Access, denying when it
-- cannot tell. They share the X-Member-Claims token and nothing else, and keeping the two apart in
-- the seeding is part of keeping them apart in the design.
--
-- WHY THIS EXISTS AT ALL
-- uSync covers content and content types, so the `accessGroup` nodes that map D365 segment codes
-- to member groups are already in git (uSync/v18/Content/access-group-*.config). What uSync does
-- NOT cover is:
--
--   * member groups         — rows in umbracoNode, created in the back office under
--                             Members > Member Groups
--   * Public Access entries — rows in umbracoAccess / umbracoAccessRule, created in the back
--                             office via Restrict Public Access on a node
--
-- Both are the intended editor workflow. Seeding them means a fresh clone demonstrates gating
-- without someone having to recreate them from a README step, in the same spirit as the Engage
-- seed. Delete them in the back office and re-run this to get them back.
--
-- WHY THE RULE MATCHES ON A GROUP NAME
-- Umbraco stores MemberRole rules as the member group's NAME, not its id
-- (Constants.Conventions.PublicAccess.MemberRoleRuleType, matched in
-- PublicAccessServiceExtensions.HasAccess by string comparison). The `memberGroups` property on
-- the accessGroup content nodes therefore also holds names, so the two line up and both survive a
-- fresh install where node ids differ.
--
-- WHY loginNodeId / noAccessNodeId POINT AT HOME
-- They are required columns, and they only matter to Umbraco's own server-rendered website
-- pipeline, which is not in use here. The Delivery API reads the RULES and ignores both. Home is
-- simply a valid node to point at.
--
-- IMPORTANT: gating also requires Umbraco:CMS:DeliveryApi:MemberAuthorization to be enabled in
-- appsettings.json, or list queries will not filter protected content at all. See the comment
-- there. Changing that setting requires a Delivery API index rebuild.
--
-- Idempotent: the records this script owns are replaced on each run.
--
-- Run with:  ./apps/umbraco/seed/seed.sh

SET NOCOUNT ON;

DECLARE @memberGroupObjectType uniqueidentifier = '366E63B9-880F-4E13-A61C-98069B029728';
DECLARE @documentObjectType uniqueidentifier = 'C66BA18E-EAF3-4CFF-8A22-41B16D66A972';

-------------------------------------------------------------------------------
-- 1. Member groups — the access tiers editors pick in Restrict Public Access.
--
--    Umbraco owns these. They are deliberately NOT named after D365 segments: an access tier is
--    an editorial concept, and the mapping from CRM segments to tiers lives in the accessGroup
--    content so a tier can later be granted by something that is not a D365 segment.
-------------------------------------------------------------------------------
DECLARE @groups TABLE (name nvarchar(255));
INSERT INTO @groups (name) VALUES
  (N'Clinical Archive'),
  (N'Retired Members'),
  (N'Students');

INSERT INTO umbracoNode
  (uniqueId, parentId, level, path, sortOrder, trashed, nodeUser, text, nodeObjectType, createDate)
SELECT NEWID(), -1, 1, '-1', 0, 0, NULL, g.name, @memberGroupObjectType, SYSUTCDATETIME()
FROM @groups g
WHERE NOT EXISTS (
    SELECT 1 FROM umbracoNode n
    WHERE n.nodeObjectType = @memberGroupObjectType AND n.text = g.name);

-- umbracoNode.path must contain the node's own id, which is only known after the insert.
UPDATE umbracoNode
SET path = '-1,' + CAST(id AS varchar(20))
WHERE nodeObjectType = @memberGroupObjectType
  AND path <> '-1,' + CAST(id AS varchar(20));

-------------------------------------------------------------------------------
-- 2. Public Access on the Clinical Archive section.
--
--    Entries are INHERITED: IPublicAccessService.GetEntryForContent walks the content path, so
--    one entry on the section protects every page beneath it, now and in future. That is the
--    whole reason gating is done per section rather than per page.
-------------------------------------------------------------------------------
DECLARE @section int = (SELECT id FROM umbracoNode
                        WHERE uniqueId = 'FEA185D9-2DEE-579C-A67B-7FBCCAFB4848'
                          AND nodeObjectType = @documentObjectType);
DECLARE @home int = (SELECT id FROM umbracoNode
                     WHERE uniqueId = 'C2B023CA-61EB-4978-A429-BE6504255462'
                       AND nodeObjectType = @documentObjectType);

IF @section IS NULL OR @home IS NULL
BEGIN
    RAISERROR('Clinical Archive or Home content not found. Start Umbraco so uSync imports content first.', 16, 1);
    RETURN;
END

DECLARE @accessId uniqueidentifier = 'A66E1D3C-9F2B-4C55-9F3E-7D1B0A5C4E21';

DELETE FROM umbracoAccessRule WHERE accessId = @accessId;
DELETE FROM umbracoAccess WHERE id = @accessId;

INSERT INTO umbracoAccess (id, nodeId, loginNodeId, noAccessNodeId, createDate, updateDate)
VALUES (@accessId, @section, @home, @home, SYSUTCDATETIME(), SYSUTCDATETIME());

INSERT INTO umbracoAccessRule (id, accessId, ruleValue, ruleType, createDate, updateDate)
VALUES (NEWID(), @accessId, N'Clinical Archive', 'MemberRole', SYSUTCDATETIME(), SYSUTCDATETIME());

-------------------------------------------------------------------------------
-- Report: who can read what.
-------------------------------------------------------------------------------
SELECT n.text AS protected_section, r.ruleType, r.ruleValue AS member_group
FROM umbracoAccess a
JOIN umbracoAccessRule r ON r.accessId = a.id
JOIN umbracoNode n ON n.id = a.nodeId;

SELECT text AS member_group, id AS node_id
FROM umbracoNode
WHERE nodeObjectType = @memberGroupObjectType
ORDER BY text;
