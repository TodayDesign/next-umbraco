using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace MyDockerProject.Personalization.D365;

/// <summary>
///     Verified D365 member context for the current request, as asserted by the front end.
/// </summary>
public sealed record MemberClaims(
    string MemberId,
    IReadOnlyList<string> Segments,
    string? Location,
    string? LocationCategory,
    string? RegisteredAt);

public interface IMemberClaimsReader
{
    /// <summary>
    ///     Reads and verifies the X-Member-Claims token on the current request, or returns null
    ///     when there is none, it fails verification, or no secret is configured.
    /// </summary>
    MemberClaims? GetVerifiedClaims();
}

/// <summary>
///     Reads the signed member context the Next.js app presents on each Delivery API request.
///     <para>
///         Engage's PersonalizationVisitorProfile has no slot for custom data, so member context
///         cannot live on the visitor profile — it is asserted per request and verified here. The
///         upside is that no member data is ever persisted by the CMS.
///     </para>
/// </summary>
public sealed class MemberClaimsReader : IMemberClaimsReader
{
    public const string HeaderName = "X-Member-Claims";

    // Verification happens once per request even when several rules ask for the claims.
    private const string RequestCacheKey = "d365:member-claims";

    private static readonly JsonWebTokenHandler TokenHandler = new();

    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly D365Options _options;
    private readonly ILogger<MemberClaimsReader> _logger;

    public MemberClaimsReader(
        IHttpContextAccessor httpContextAccessor,
        IOptions<D365Options> options,
        ILogger<MemberClaimsReader> logger)
    {
        _httpContextAccessor = httpContextAccessor;
        _options = options.Value;
        _logger = logger;
    }

    public MemberClaims? GetVerifiedClaims()
    {
        var context = _httpContextAccessor.HttpContext;
        if (context is null)
        {
            return null;
        }

        if (context.Items.TryGetValue(RequestCacheKey, out var cached))
        {
            return cached as MemberClaims;
        }

        var claims = Verify(context);

        // Cached even when null, so a request without claims does not re-attempt verification
        // for every rule that is evaluated.
        context.Items[RequestCacheKey] = claims;
        return claims;
    }

    private MemberClaims? Verify(HttpContext context)
    {
        var token = context.Request.Headers[HeaderName].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        if (string.IsNullOrEmpty(_options.ClaimsSecret))
        {
            // Refuse to act on claims we cannot verify. Failing closed means an unconfigured
            // secret shows unpersonalised content rather than trusting whatever was sent.
            _logger.LogWarning(
                "{Header} was present but D365:ClaimsSecret is not configured; ignoring it.",
                HeaderName);
            return null;
        }

        var parameters = new TokenValidationParameters
        {
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(_options.ClaimsSecret)),
            ValidateIssuerSigningKey = true,
            ValidateLifetime = true,
            // Not an OIDC token: there is one issuer and one audience by construction.
            ValidateIssuer = false,
            ValidateAudience = false,
            // Pin the algorithm so a token cannot downgrade itself (e.g. to "none").
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            // The token is minted per request with a short lifetime; a five-minute default skew
            // would make that lifetime meaningless.
            ClockSkew = TimeSpan.FromSeconds(30),
        };

        var result = TokenHandler.ValidateTokenAsync(token, parameters)
            .GetAwaiter()
            .GetResult();

        if (!result.IsValid || result.SecurityToken is not JsonWebToken jwt)
        {
            _logger.LogWarning(
                result.Exception,
                "Rejected an invalid {Header} token.",
                HeaderName);
            return null;
        }

        var memberId = jwt.Subject;
        if (string.IsNullOrWhiteSpace(memberId))
        {
            return null;
        }

        return new MemberClaims(
            memberId,
            ReadStringList(jwt, "segments"),
            ReadString(jwt, "location"),
            ReadString(jwt, "locationCategory"),
            ReadString(jwt, "registeredAt"));
    }

    private static IReadOnlyList<string> ReadStringList(JsonWebToken jwt, string claim)
    {
        return jwt.TryGetPayloadValue<List<string>>(claim, out var values) && values is not null
            ? values
            : [];
    }

    private static string? ReadString(JsonWebToken jwt, string claim)
    {
        return jwt.TryGetPayloadValue<string>(claim, out var value) ? value : null;
    }
}
