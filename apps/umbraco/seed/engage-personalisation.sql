-- Seeds the Umbraco Engage personalisation configuration for the D365 demo.
--
-- WHY THIS EXISTS
-- uSync covers content (including the per-segment content variants — see the Segment="..."
-- attributes in uSync/v18/Content/*.config) but it does NOT cover Engage's own configuration.
-- Engage segments, their rules, and the "applied personalisation" records that make a variant
-- live are rows in Engage's own tables and exist only in the database. Without this script a
-- fresh clone gets the content variants but no working personalisation, and fails *silently* —
-- every page just renders the default.
--
-- WHY IT PINS APPLIED-PERSONALISATION IDs
-- Umbraco addresses a segment variant by the alias engage_personalization_<N>, and N is the
-- APPLIED PERSONALISATION id — not the segment id. So the ids below are load-bearing:
--
--     Resources for you   junior=1  student=2  senior=3  retired=4
--     Working hours       junior-doctor AND TimeOfDay = 10
--
-- WHY THESE TARGET BLOCKS AND NOT PAGES
-- An applied personalisation is per (segment, NODE). Personalised properties therefore live on a
-- `resourcesForYou` block under Settings > Blocks, which pages merely reference, so there is one
-- set of applied personalisations per BLOCK and a page that shows the block costs nothing in this
-- file. Putting the personalised property on the `page` doctype instead would need a full set per
-- page: every new page would mean four more rows here plus four more hand-picked resource lists
-- in uSync, and every new segment would mean touching every page.
--
-- WHY SinglePage (type 0) AND NOT MultiPage (type 1)
-- Engage supports both: one record per node (SinglePage), or one record covering several
-- (MultiPage, chosen via the back office's multi-page picker). MultiPage looks tidier — one
-- entry per segment, one alias, no repeated names — but a MultiPage record is NOT clickable in
-- the back office, so editors lose the side-by-side "variant next to the original" editor that
-- is the whole point of authoring variants. Opening that editor needs one specific node.
--
-- So: one record per (segment, block), named "<Segment> – <Block>" so the list reads clearly.
--
-- Those aliases are committed in the uSync content files. Change them and the committed content
-- variants point at the wrong audience.
--
-- Content node ids are resolved by GUID rather than hardcoded, because umbracoNode ids are
-- identity values and differ on a freshly installed database.
--
-- Idempotent: the records this script owns are replaced on each run.
--
-- Run with:  ./apps/umbraco/seed/seed.sh

SET NOCOUNT ON;

DECLARE @user uniqueidentifier = (SELECT TOP 1 [key] FROM umbracoUser ORDER BY id);

-- Page variants are stored against the default language's ISO code. A NULL culture here means
-- Engage never resolves the variant.
DECLARE @culture nvarchar(20) = (SELECT TOP 1 languageISOCode FROM umbracoLanguage
                                 ORDER BY isDefaultVariantLang DESC, id);

-- The two reusable blocks under Settings > Blocks. Pages reference these; personalisation is
-- applied here, not on the pages.
DECLARE @blockResources int = (SELECT id FROM umbracoNode
                               WHERE uniqueId = '530C97AD-3B5C-482A-A67A-22E303CF47A9');
DECLARE @blockWorkingHours int = (SELECT id FROM umbracoNode
                                  WHERE uniqueId = '20998E9E-10F6-4CF9-AF3B-47864229E39C');

IF @blockResources IS NULL OR @blockWorkingHours IS NULL
BEGIN
    RAISERROR('Block content not found under Settings > Blocks. Start Umbraco so uSync imports content first.', 16, 1);
    RETURN;
END

-- The four D365 segments. `code` must match a segment code served by the mock CRM
-- (apps/mock-d365/src/data/segments.json); the rule matches on it.
DECLARE @segments TABLE (id bigint, name nvarchar(255), code varchar(100));
INSERT INTO @segments (id, name, code) VALUES
  (1, 'Junior Doctor',  'junior-doctor'),
  (2, 'Student',        'student'),
  (3, 'Senior Doctor',  'senior-doctor'),
  (4, 'Retired Doctor', 'retired-doctor');

-- One applied personalisation per (segment, block). The id IS the alias suffix, so these are
-- pinned — see the header. Four rows total, however many pages show the block.
DECLARE @applied TABLE (appliedId bigint, segmentId bigint, nodeId int, blockLabel nvarchar(50));
INSERT INTO @applied (appliedId, segmentId, nodeId, blockLabel) VALUES
  (1, 1, @blockResources, 'Resources for you'),
  (2, 2, @blockResources, 'Resources for you'),
  (3, 3, @blockResources, 'Resources for you'),
  (4, 4, @blockResources, 'Resources for you');

-------------------------------------------------------------------------------
-- 1. Segments
-------------------------------------------------------------------------------
SET IDENTITY_INSERT umbracoEngagePersonalizationSegment ON;

INSERT INTO umbracoEngagePersonalizationSegment
  (id, [key], name, description, created, updated, isTemporary, sortOrder,
   controlGroupSize, isDeleted, createdByUmbracoUserKey)
SELECT s.id, NEWID(), s.name, 'D365 segment: ' + s.code, SYSUTCDATETIME(), SYSUTCDATETIME(),
       0, s.id - 1, 0, 0, @user
FROM @segments s
WHERE NOT EXISTS (SELECT 1 FROM umbracoEngagePersonalizationSegment e WHERE e.id = s.id);

SET IDENTITY_INSERT umbracoEngagePersonalizationSegment OFF;

-- Keep names/descriptions in step if the script is edited and re-run.
UPDATE e
SET name = s.name, description = 'D365 segment: ' + s.code, updated = SYSUTCDATETIME()
FROM umbracoEngagePersonalizationSegment e
JOIN @segments s ON s.id = e.id;

-------------------------------------------------------------------------------
-- 2. One D365Segment rule per segment
--    `type` matches D365SegmentRule.TypeAlias in C# and meta.type in the back-office
--    manifest. `config` is what D365SegmentRuleConfig deserialises.
-------------------------------------------------------------------------------
DELETE r
FROM umbracoEngagePersonalizationSegmentRule r
JOIN @segments s ON s.id = r.segmentId;

-- Persona rules must not coexist with these: personas are scored and inferred, so a persona rule
-- on a segment would loosen membership that the CRM defines authoritatively.
DELETE FROM umbracoEngagePersonalizationSegmentRule WHERE type = 'Persona';

INSERT INTO umbracoEngagePersonalizationSegmentRule
  ([key], segmentId, type, config, created, updated, isNegation)
SELECT NEWID(), s.id, 'D365Segment',
       '{"segments":["' + s.code + '"]}', SYSUTCDATETIME(), SYSUTCDATETIME(), 0
FROM @segments s;

-------------------------------------------------------------------------------
-- 3. Applied personalisations — what makes Engage actually evaluate a segment.
--    Without one, the rule is loaded but IsSatisfied() is never called.
--
--    Values confirmed against a record the back office created itself:
--      type = 0  -> AppliedPersonalizationType.SinglePage (1 = MultiPage; see the header for
--                   why SinglePage is the right choice here).
--      culture   -> the default language ISO code, NOT NULL. Page variants written with a NULL
--                   culture are silently never resolved, so this matters.
-------------------------------------------------------------------------------
DELETE v
FROM umbracoEngagePersonalizationAppliedPersonalizationUmbracoPageVariant v
JOIN umbracoEngagePersonalizationAppliedPersonalization ap ON ap.id = v.personalizationId
JOIN @segments s ON s.id = ap.segmentId;

DELETE ap
FROM umbracoEngagePersonalizationAppliedPersonalization ap
JOIN @segments s ON s.id = ap.segmentId;

SET IDENTITY_INSERT umbracoEngagePersonalizationAppliedPersonalization ON;

INSERT INTO umbracoEngagePersonalizationAppliedPersonalization
  (id, [key], segmentId, type, name, description, isActive, created, invalid,
   createdByUmbracoUserKey)
SELECT a.appliedId, NEWID(), a.segmentId, 0, -- 0 = SinglePage, so it stays clickable
       s.name + N' – ' + a.blockLabel,
       'Personalised resources for ' + s.name + ' on the ' + a.blockLabel + ' block',
       1, SYSUTCDATETIME(), 0, @user
FROM @applied a
JOIN @segments s ON s.id = a.segmentId;

SET IDENTITY_INSERT umbracoEngagePersonalizationAppliedPersonalization OFF;

-- Exactly one page-variant row per applied personalisation — that is what SinglePage means.
INSERT INTO umbracoEngagePersonalizationAppliedPersonalizationUmbracoPageVariant
  ([key], personalizationId, nodeId, culture)
SELECT NEWID(), a.appliedId, a.nodeId, @culture
FROM @applied a;

-------------------------------------------------------------------------------
-- 4. A COMPOSED segment: a D365 rule AND a native Engage rule on one segment.
--
--    This is the claim that matters — a D365 segment is a parameter Engage can combine with
--    its own, not a separate mechanism bolted alongside. Rules on a segment are ANDed, so this
--    matches only a junior doctor AND only inside the time window.
--
--    Kept on its OWN block ("Resources in working hours", referenced by About us) so it cannot
--    collide with the per-segment personalisations on the main block. A junior doctor inside the
--    window satisfies both this segment and the plain Junior Doctor segment, and two applied
--    personalisations matching the same node would leave variant precedence deciding what
--    renders — which would muddy the main demo. Separate blocks keep them independent.
--
--    TimeOfDay is evaluated against SERVER time. The container runs UTC, so 00:00–12:00 here is
--    roughly 10:00–22:00 in Australian eastern time. `from`/`to` are minutes since midnight.
-------------------------------------------------------------------------------
DECLARE @composedSegment bigint = 6;
DECLARE @composedApplied bigint = 10;
DECLARE @windowFrom int = 0;    -- 00:00 server time
DECLARE @windowTo int = 720;    -- 12:00 server time

DELETE v
FROM umbracoEngagePersonalizationAppliedPersonalizationUmbracoPageVariant v
JOIN umbracoEngagePersonalizationAppliedPersonalization ap ON ap.id = v.personalizationId
WHERE ap.segmentId = @composedSegment;

DELETE FROM umbracoEngagePersonalizationAppliedPersonalization WHERE segmentId = @composedSegment;
DELETE FROM umbracoEngagePersonalizationSegmentRule WHERE segmentId = @composedSegment;
DELETE FROM umbracoEngagePersonalizationSegment WHERE id = @composedSegment;

SET IDENTITY_INSERT umbracoEngagePersonalizationSegment ON;
INSERT INTO umbracoEngagePersonalizationSegment
  (id, [key], name, description, created, updated, isTemporary, sortOrder,
   controlGroupSize, isDeleted, createdByUmbracoUserKey)
VALUES (@composedSegment, NEWID(), 'Junior Doctor in working hours',
        'D365 junior-doctor AND time of day (server time). Demonstrates rule composition.',
        SYSUTCDATETIME(), SYSUTCDATETIME(), 0, 5, 0, 0, @user);
SET IDENTITY_INSERT umbracoEngagePersonalizationSegment OFF;

INSERT INTO umbracoEngagePersonalizationSegmentRule
  ([key], segmentId, type, config, created, updated, isNegation)
VALUES
  (NEWID(), @composedSegment, 'D365Segment', '{"segments":["junior-doctor"]}',
   SYSUTCDATETIME(), SYSUTCDATETIME(), 0),
  (NEWID(), @composedSegment, 'TimeOfDay',
   '{"TimeRanges":[{"from":' + CAST(@windowFrom AS varchar(10)) + ',"to":'
     + CAST(@windowTo AS varchar(10)) + '}]}',
   SYSUTCDATETIME(), SYSUTCDATETIME(), 0);

SET IDENTITY_INSERT umbracoEngagePersonalizationAppliedPersonalization ON;
INSERT INTO umbracoEngagePersonalizationAppliedPersonalization
  (id, [key], segmentId, type, name, description, isActive, created, invalid,
   createdByUmbracoUserKey)
VALUES (@composedApplied, NEWID(), @composedSegment, 0,
        N'Junior Doctor in working hours – Resources in working hours',
        'Composed D365 + TimeOfDay personalisation', 1, SYSUTCDATETIME(), 0, @user);
SET IDENTITY_INSERT umbracoEngagePersonalizationAppliedPersonalization OFF;

INSERT INTO umbracoEngagePersonalizationAppliedPersonalizationUmbracoPageVariant
  ([key], personalizationId, nodeId, culture)
VALUES (NEWID(), @composedApplied, @blockWorkingHours, @culture);

-------------------------------------------------------------------------------
-- Report: the alias each (segment, block) pair is addressed by.
-------------------------------------------------------------------------------
SELECT 'engage_personalization_' + CAST(a.appliedId AS varchar(10)) AS alias,
       s.code                                                      AS d365_segment,
       a.blockLabel                                                AS block,
       r.config                                                    AS rule_config
FROM @applied a
JOIN @segments s ON s.id = a.segmentId
LEFT JOIN umbracoEngagePersonalizationSegmentRule r
  ON r.segmentId = s.id AND r.type = 'D365Segment'
ORDER BY a.appliedId;

SELECT 'engage_personalization_' + CAST(@composedApplied AS varchar(10)) AS alias,
       'junior-doctor + TimeOfDay'                                       AS composed_rules,
       'Resources in working hours'                                       AS block,
       CAST(@windowFrom / 60 AS varchar(2)) + ':00–'
         + CAST(@windowTo / 60 AS varchar(2)) + ':00 server time'        AS window;
