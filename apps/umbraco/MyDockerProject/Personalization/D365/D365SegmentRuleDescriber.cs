using Umbraco.Cms.Core.Composing;
using Umbraco.Engage.Infrastructure.Personalization.Segments.Rules;

namespace MyDockerProject.Personalization.D365;

/// <summary>
///     Renders the human-readable summary shown against a D365 segment rule in the back office,
///     resolving CRM codes to their display names. Discovered automatically —
///     <see cref="ISegmentRuleDescriber" /> extends <see cref="IDiscoverable" />, so unlike the
///     factory this needs no explicit registration.
/// </summary>
public sealed class D365SegmentRuleDescriber : ISegmentRuleDescriber
{
    private readonly ID365Client _client;

    public D365SegmentRuleDescriber(ID365Client client) => _client = client;

    public string RuleType => D365SegmentRule.TypeAlias;

    public string Describe(ISegmentRule rule)
    {
        if (rule is not D365SegmentRule d365Rule || d365Rule.TypedConfig.Segments.Count == 0)
        {
            return "D365 segment: none selected";
        }

        var known = _client.GetSegmentsAsync().GetAwaiter().GetResult();

        var names = d365Rule.TypedConfig.Segments.Select(code =>
        {
            var match = known.FirstOrDefault(
                segment => string.Equals(segment.Code, code, StringComparison.OrdinalIgnoreCase));

            // Flag codes the CRM no longer defines, so a stale rule is visible in the list rather
            // than looking like a valid one that simply never matches.
            return match is null ? $"{code} (not in D365)" : match.Name;
        });

        var prefix = d365Rule.IsNegation ? "Not in D365 segment" : "In D365 segment";
        return $"{prefix}: {string.Join(", ", names)}";
    }
}
