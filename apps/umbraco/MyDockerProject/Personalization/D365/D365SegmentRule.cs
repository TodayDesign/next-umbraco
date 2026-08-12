using Microsoft.Extensions.Logging;
using System.Text.Json;
using System.Text.Json.Serialization;
using Umbraco.Engage.Infrastructure.Personalization.PersonalizationProfile;
using Umbraco.Engage.Infrastructure.Personalization.Segments.Rules;

namespace MyDockerProject.Personalization.D365;

/// <summary>
///     Stored configuration for a D365 segment rule: the CRM segment codes it matches.
///     Serialised into the `config` column of umbracoEngagePersonalizationSegmentRule, the same
///     way built-in rules store theirs (e.g. the Persona rule's {"Personas":[1]}).
/// </summary>
public sealed class D365SegmentRuleConfig
{
    [JsonPropertyName("segments")]
    public List<string> Segments { get; set; } = [];
}

/// <summary>
///     Segment rule matching a visitor's D365 segment membership.
///     <para>
///         Implements <see cref="ISegmentRule" /> directly rather than deriving from
///         BaseSegmentRule&lt;T&gt;: that base type's constructor is not public, and being explicit
///         here avoids depending on undocumented protected API. The properties are plain state
///         either way.
///     </para>
/// </summary>
public sealed class D365SegmentRule : ISegmentRule
{
    /// <summary>
    ///     Discriminator persisted in the rule's `type` column and matched by the back-office
    ///     manifest's meta.type. Changing this orphans existing rules.
    /// </summary>
    public const string TypeAlias = "D365Segment";

    private readonly IMemberClaimsReader _claimsReader;
    private readonly ILogger _logger;

    public D365SegmentRule(
        long id,
        Guid key,
        long segmentId,
        string type,
        string config,
        bool isNegation,
        DateTime created,
        DateTime? updated,
        D365SegmentRuleConfig typedConfig,
        IMemberClaimsReader claimsReader,
        ILogger logger)
    {
        _logger = logger;
        Id = id;
        Key = key;
        SegmentId = segmentId;
        Type = type;
        Config = config;
        IsNegation = isNegation;
        Created = created;
        Updated = updated;
        TypedConfig = typedConfig;
        _claimsReader = claimsReader;
    }

    public long Id { get; }

    public Guid Key { get; }

    public long SegmentId { get; }

    public string Type { get; }

    public string Config { get; }

    public bool IsNegation { get; }

    public DateTime Created { get; }

    public DateTime? Updated { get; }

    public D365SegmentRuleConfig TypedConfig { get; }

    /// <summary>
    ///     Set by <see cref="D365SegmentRuleFactory" /> when the rule names a segment the CRM no
    ///     longer defines, so the back office can flag it rather than leaving a rule that silently
    ///     never matches.
    /// </summary>
    public bool HasStaleReferences { get; init; }

    /// <summary>
    ///     Always re-evaluate. Engage caches rule outcomes per visitor in
    ///     PersonalizationVisitorProfile.SegmentRuleResults; with <c>Once</c>, a visitor who signed
    ///     in as a different member — or whose segment changed in D365 — would keep matching the
    ///     previous result for the life of their profile. The claims token is already on the
    ///     request, so re-evaluating costs nothing.
    /// </summary>
    public SegmentRuleValidationMode ValidationMode => SegmentRuleValidationMode.Always;

    public bool IsSatisfied(IPersonalizationProfile context)
    {
        // An empty segment list is "never", not "everyone". Matching on an empty set would make
        // an unconfigured rule satisfied for every member — the worst possible default.
        if (TypedConfig.Segments.Count == 0)
        {
            _logger.LogDebug(
                "D365 rule {RuleId} (segment {SegmentId}) has no configured segments; not satisfied.",
                Id, SegmentId);
            return false;
        }

        var claims = _claimsReader.GetVerifiedClaims();
        if (claims is null)
        {
            // Anonymous, or claims failed verification: not a member of any D365 segment.
            _logger.LogDebug(
                "D365 rule {RuleId} (segment {SegmentId}): no verified member claims on request; not satisfied.",
                Id, SegmentId);
            return false;
        }

        // Membership is many-to-many in principle, so match on intersection.
        var satisfied = claims.Segments.Any(
            segment => TypedConfig.Segments.Contains(segment, StringComparer.OrdinalIgnoreCase));

        _logger.LogDebug(
            "D365 rule {RuleId} (segment {SegmentId}): member {MemberId} in [{MemberSegments}], rule wants [{RuleSegments}] -> {Satisfied}",
            Id,
            SegmentId,
            claims.MemberId,
            string.Join(", ", claims.Segments),
            string.Join(", ", TypedConfig.Segments),
            satisfied);

        return satisfied;
    }
}

/// <summary>
///     Creates <see cref="D365SegmentRule" /> instances from stored configuration.
///     <para>
///         Implements <see cref="ISegmentRuleFactory" /> directly rather than deriving from
///         SegmentRuleFactory&lt;TRule, TConfig&gt;, because the rule needs a service injected and
///         that base type constructs rules from a fixed constructor signature.
///     </para>
///     <para>
///         Engage resolves factories as IEnumerable&lt;ISegmentRuleFactory&gt; from the container
///         (see SegmentDtoMapper), so registering this in DI is all that is required — there is no
///         collection builder to add to.
///     </para>
/// </summary>
public sealed class D365SegmentRuleFactory : ISegmentRuleFactory
{
    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private readonly IMemberClaimsReader _claimsReader;
    private readonly ID365Client _client;
    private readonly ILogger<D365SegmentRuleFactory> _logger;

    public D365SegmentRuleFactory(
        IMemberClaimsReader claimsReader,
        ID365Client client,
        ILogger<D365SegmentRuleFactory> logger)
    {
        _claimsReader = claimsReader;
        _client = client;
        _logger = logger;

        // Logged once at construction: the clearest confirmation that Engage actually resolved
        // this factory from the container and knows about the rule type.
        _logger.LogInformation(
            "D365 segment rule factory registered for rule type {RuleType}.",
            D365SegmentRule.TypeAlias);
    }

    public string RuleType => D365SegmentRule.TypeAlias;

    public ISegmentRule CreateRule(
        string config,
        bool isNegation,
        long id,
        Guid key,
        long segmentId,
        DateTime created,
        DateTime? updated)
    {
        var typedConfig = Deserialize(config);
        var stale = HasUnknownSegments(typedConfig);

        _logger.LogDebug(
            "Creating D365 rule {RuleId} for segment {SegmentId} from config {Config}",
            id, segmentId, config);

        if (stale)
        {
            // Warn, not debug: a rule naming a segment the CRM no longer defines can never
            // match, and would otherwise fail silently.
            _logger.LogWarning(
                "D365 rule {RuleId} (segment {SegmentId}) has stale references — the CRM no "
                    + "longer defines: {UnknownSegments}",
                id,
                segmentId,
                string.Join(", ", UnknownSegments(typedConfig)));
        }

        return new D365SegmentRule(
            id,
            key,
            segmentId,
            RuleType,
            config,
            isNegation,
            created,
            updated,
            typedConfig,
            _claimsReader,
            _logger)
        {
            HasStaleReferences = stale,
        };
    }

    private static D365SegmentRuleConfig Deserialize(string config)
    {
        if (string.IsNullOrWhiteSpace(config))
        {
            return new D365SegmentRuleConfig();
        }

        try
        {
            return JsonSerializer.Deserialize<D365SegmentRuleConfig>(config, SerializerOptions)
                   ?? new D365SegmentRuleConfig();
        }
        catch (JsonException)
        {
            return new D365SegmentRuleConfig();
        }
    }

    private bool HasUnknownSegments(D365SegmentRuleConfig config)
        => UnknownSegments(config).Count > 0;

    /// <summary>
    ///     Configured segment codes the CRM no longer defines.
    /// </summary>
    private IReadOnlyList<string> UnknownSegments(D365SegmentRuleConfig config)
    {
        if (config.Segments.Count == 0)
        {
            return [];
        }

        var known = _client.GetSegmentsAsync().GetAwaiter().GetResult();

        // An unreachable CRM returns an empty list. Reporting every rule as stale in that case
        // would be misleading, so absence of data is not treated as absence of the segment.
        if (known.Count == 0)
        {
            return [];
        }

        return config.Segments
            .Where(code => !known.Any(
                segment => string.Equals(segment.Code, code, StringComparison.OrdinalIgnoreCase)))
            .ToList();
    }
}
