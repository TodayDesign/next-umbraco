using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Services;

namespace MyDockerProject.Authorization;

/// <summary>
///     Resolves the Umbraco member groups a visitor belongs to, given the D365 segment codes
///     asserted on their request.
///     <para>
///         The indirection is the point. An access group is an EDITORIAL concept — "who may read
///         this" — and Umbraco owns it: the member group is created in the back office and picked
///         in Restrict Public Access. A D365 segment is a CRM concept. Mapping one to the other in
///         content keeps the two from being welded together, so an access group can later be
///         satisfied by something that is not a D365 segment at all, without restructuring
///         anything.
///     </para>
/// </summary>
public interface IAccessGroupMap
{
    /// <summary>
    ///     Member group NAMES for the given D365 segment codes. Names, because that is what
    ///     <see cref="PublicAccessRule.RuleValue" /> holds for a MemberRole rule.
    /// </summary>
    IReadOnlyCollection<string> ResolveGroupNames(IEnumerable<string> d365SegmentCodes);

    /// <summary>Drops the cached mapping so the next request rebuilds it.</summary>
    void Invalidate();
}

/// <summary>
///     Builds the segment-code to member-group mapping from `accessGroup` content under
///     Settings > Access Groups.
///     <para>
///         Content rather than configuration so the mapping is editor-managed, exportable through
///         uSync, and reproducible from a fresh clone — the same treatment every other piece of
///         this site's configuration gets.
///     </para>
/// </summary>
public sealed class AccessGroupMap : IAccessGroupMap
{
    public const string ContentTypeAlias = "accessGroup";
    public const string MemberGroupsPropertyAlias = "memberGroups";
    public const string SegmentsPropertyAlias = "d365Segments";

    private const string CacheKey = "access-groups:map";

    // A safety net only. The mapping is evicted on publish (see AccessGroupCacheInvalidator), so
    // this bounds how long a missed notification can leave it stale.
    private static readonly TimeSpan CacheTtl = TimeSpan.FromMinutes(5);

    // Comma and semicolon only — NOT whitespace. Member group names contain spaces
    // ("Clinical Archive"), and splitting on those would silently shatter every one of them into
    // fragments that match nothing.
    private static readonly char[] Separators = [',', ';'];

    private readonly IContentService _contentService;
    private readonly IContentTypeService _contentTypeService;
    private readonly IMemberGroupService _memberGroupService;
    private readonly IMemoryCache _cache;
    private readonly ILogger<AccessGroupMap> _logger;

    public AccessGroupMap(
        IContentService contentService,
        IContentTypeService contentTypeService,
        IMemberGroupService memberGroupService,
        IMemoryCache cache,
        ILogger<AccessGroupMap> logger)
    {
        _contentService = contentService;
        _contentTypeService = contentTypeService;
        _memberGroupService = memberGroupService;
        _cache = cache;
        _logger = logger;
    }

    public IReadOnlyCollection<string> ResolveGroupNames(IEnumerable<string> d365SegmentCodes)
    {
        var map = GetMap();
        if (map.Count == 0)
        {
            return [];
        }

        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var code in d365SegmentCodes)
        {
            if (map.TryGetValue(code, out var groups))
            {
                names.UnionWith(groups);
            }
        }

        return names;
    }

    public void Invalidate()
    {
        _cache.Remove(CacheKey);
    }

    private IReadOnlyDictionary<string, IReadOnlyCollection<string>> GetMap()
    {
        return _cache.GetOrCreate(CacheKey, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = CacheTtl;
            return BuildMap();
        }) ?? EmptyMap;
    }

    private static readonly IReadOnlyDictionary<string, IReadOnlyCollection<string>> EmptyMap =
        new Dictionary<string, IReadOnlyCollection<string>>();

    private IReadOnlyDictionary<string, IReadOnlyCollection<string>> BuildMap()
    {
        var contentType = _contentTypeService.Get(ContentTypeAlias);
        if (contentType is null)
        {
            // The doctype is part of the uSync schema, so this means an incomplete import rather
            // than a site that has chosen not to gate anything.
            _logger.LogWarning(
                "Content type '{Alias}' was not found; no content is reachable through access groups.",
                ContentTypeAlias);
            return EmptyMap;
        }

        // No filter: there are a handful of these, and the whole set is needed to build the map.
        var accessGroups = _contentService
            .GetPagedOfType(contentType.Id, 0, int.MaxValue, out _, filter: null!)
            .Where(content => content.Published)
            .ToArray();

        var existingGroupNames = _memberGroupService
            .GetAllAsync()
            .GetAwaiter()
            .GetResult()
            .Select(group => group.Name)
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .Select(name => name!)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var builder = new Dictionary<string, HashSet<string>>(StringComparer.OrdinalIgnoreCase);

        foreach (var accessGroup in accessGroups)
        {
            var groupNames = ResolveMemberGroupNames(accessGroup, existingGroupNames);
            if (groupNames.Count == 0)
            {
                // An access group naming no live member group can never grant anything. Warn
                // rather than fail: the safe outcome is already "no access".
                _logger.LogWarning(
                    "Access group '{Name}' names no existing member group, so it grants nothing.",
                    accessGroup.Name);
                continue;
            }

            foreach (var code in SplitValues(accessGroup.GetValue<string>(SegmentsPropertyAlias)))
            {
                if (!builder.TryGetValue(code, out var names))
                {
                    names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                    builder[code] = names;
                }

                names.UnionWith(groupNames);
            }
        }

        _logger.LogInformation(
            "Access group map built: {CodeCount} D365 segment code(s) across {GroupCount} access group(s).",
            builder.Count, accessGroups.Length);

        return builder.ToDictionary(
            pair => pair.Key,
            pair => (IReadOnlyCollection<string>)pair.Value,
            StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>
    ///     Member group names, filtered to those that actually exist.
    ///     <para>
    ///         A name matching no group is dropped and logged, rather than passed through. Passing
    ///         it through would be harmless today — no Public Access rule could match it either —
    ///         but it would turn a typo into a permanently unsatisfiable tier that looks configured.
    ///         Same reasoning as stale D365 codes on a segment rule.
    ///     </para>
    /// </summary>
    private IReadOnlyCollection<string> ResolveMemberGroupNames(
        IContent accessGroup,
        IReadOnlySet<string> existingGroupNames)
    {
        var named = SplitValues(accessGroup.GetValue<string>(MemberGroupsPropertyAlias)).ToArray();

        var known = named.Where(existingGroupNames.Contains).ToArray();

        var unknown = named.Except(known, StringComparer.OrdinalIgnoreCase).ToArray();
        if (unknown.Length > 0)
        {
            _logger.LogWarning(
                "Access group '{Name}' references member group(s) that do not exist: {Unknown}. "
                + "They grant nothing. Create them under Members > Member Groups, or correct the spelling.",
                accessGroup.Name,
                string.Join(", ", unknown));
        }

        return known;
    }

    private static IEnumerable<string> SplitValues(string? raw)
    {
        return string.IsNullOrWhiteSpace(raw)
            ? []
            : raw.Split(Separators, StringSplitOptions.RemoveEmptyEntries)
                .Select(value => value.Trim())
                .Where(value => value.Length > 0);
    }
}
