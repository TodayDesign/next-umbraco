using Microsoft.Extensions.Logging;
using MyDockerProject.Personalization.D365;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.DeliveryApi;
using Umbraco.Cms.Core.Models.DeliveryApi;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Security;
using Umbraco.Cms.Core.Services;

namespace MyDockerProject.Authorization;

/// <summary>
///     Decides what the caller of a Delivery API request is allowed to read, from the signed
///     member claims the front end presents.
///     <para>
///         THIS IS AUTHORISATION, NOT PERSONALISATION. Engage decides which VARIANT of a document
///         a visitor sees and degrades to the default when it cannot tell; this decides whether
///         they may see the document at all, and denies when it cannot tell. The two share a
///         trust anchor — the <c>X-Member-Claims</c> token — and nothing else. Keeping them apart
///         is deliberate: a gate that "degrades gracefully" is not a gate.
///     </para>
///     <para>
///         Replaces Umbraco's own RequestMemberAccessService, which resolves the caller from an
///         Umbraco member session. There are no Umbraco members here — identity lives in D365 and
///         the session lives in the Next.js app — so membership is asserted per request instead.
///         Umbraco's native Public Access rules still do the actual deciding; only the answer to
///         "which groups is this caller in" comes from somewhere else.
///     </para>
/// </summary>
public sealed class D365RequestMemberAccessService : IRequestMemberAccessService
{
    private readonly IMemberClaimsReader _claimsReader;
    private readonly IAccessGroupMap _accessGroupMap;
    private readonly IPublicAccessService _publicAccessService;
    private readonly ILogger<D365RequestMemberAccessService> _logger;

    public D365RequestMemberAccessService(
        IMemberClaimsReader claimsReader,
        IAccessGroupMap accessGroupMap,
        IPublicAccessService publicAccessService,
        ILogger<D365RequestMemberAccessService> logger)
    {
        _claimsReader = claimsReader;
        _accessGroupMap = accessGroupMap;
        _publicAccessService = publicAccessService;
        _logger = logger;
    }

    /// <summary>
    ///     The caller's group membership, used by the Delivery API's QUERY endpoint to filter the
    ///     content index.
    ///     <para>
    ///         Only consulted when member authorization is enabled in configuration — see the
    ///         comment on DeliveryApi:MemberAuthorization in appsettings.json. With it disabled,
    ///         Umbraco skips index filtering entirely and protected content is returned to
    ///         everyone by list queries.
    ///     </para>
    /// </summary>
    public Task<ProtectedAccess> MemberAccessAsync()
    {
        var roles = CurrentGroupNames();

        // No member key: these callers have no Umbraco member record, so a MemberUsername rule
        // can never match one of them. Group rules are the only mechanism in play.
        return Task.FromResult(
            roles.Count == 0 ? ProtectedAccess.None : new ProtectedAccess(null, [.. roles]));
    }

    /// <summary>
    ///     Whether the caller may read one specific item, used by the Delivery API's ITEM
    ///     endpoints.
    ///     <para>
    ///         Evaluates the Public Access entry directly rather than delegating to
    ///         <see cref="IPublicAccessChecker" />. That implementation resolves the caller through
    ///         IMemberManager and reports NotLoggedIn when no member record comes back — which is
    ///         always, here. The rule check itself needs nothing but group names, so it is done
    ///         here against the same entry Umbraco would have used.
    ///     </para>
    /// </summary>
    public Task<PublicAccessStatus> MemberHasAccessToAsync(IPublishedContent content)
    {
        // Entries are inherited: GetEntryForContent walks the path, so protecting a section
        // protects everything beneath it without a rule per page.
        var entry = _publicAccessService.GetEntryForContent(content.Path);
        if (entry is null)
        {
            return Task.FromResult(PublicAccessStatus.AccessAccepted);
        }

        var claims = _claimsReader.GetVerifiedClaims();
        if (claims is null)
        {
            // Anonymous, or claims that failed verification. Both mean "prove nothing, get
            // nothing" — an unverifiable token is treated exactly like no token.
            return Task.FromResult(PublicAccessStatus.NotLoggedIn);
        }

        var roles = CurrentGroupNames();

        var satisfied = entry.Rules.Any(rule =>
            rule.RuleType == Constants.Conventions.PublicAccess.MemberRoleRuleType
            && rule.RuleValue is not null
            && roles.Contains(rule.RuleValue));

        if (!satisfied)
        {
            _logger.LogDebug(
                "Member {MemberId} denied access to {Path}: holds [{Roles}], entry requires [{Required}].",
                claims.MemberId,
                content.Path,
                string.Join(", ", roles),
                string.Join(", ", entry.Rules.Select(rule => rule.RuleValue)));
        }

        return Task.FromResult(
            satisfied ? PublicAccessStatus.AccessAccepted : PublicAccessStatus.AccessDenied);
    }

    private HashSet<string> CurrentGroupNames()
    {
        var claims = _claimsReader.GetVerifiedClaims();

        return claims is null
            ? new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            : new HashSet<string>(
                _accessGroupMap.ResolveGroupNames(claims.Segments),
                StringComparer.OrdinalIgnoreCase);
    }
}
