namespace MyDockerProject.Personalization.D365;

/// <summary>
///     Options for the D365 Customer Insights integration, bound from the "D365" section of
///     appsettings.
/// </summary>
public sealed class D365Options
{
    public const string SectionName = "D365";

    /// <summary>
    ///     Origin of the CRM service. In local development Umbraco runs in a container while the
    ///     mock CRM runs on the host, so this defaults to host.docker.internal rather than
    ///     localhost.
    /// </summary>
    public string BaseUrl { get; set; } = "http://host.docker.internal:3001";

    /// <summary>
    ///     Shared secret used to verify the HS256 signature on the X-Member-Claims token. Must
    ///     match MEMBER_CLAIMS_SECRET in the Next.js app. Personalisation is skipped entirely
    ///     when this is empty, rather than trusting unsigned claims.
    /// </summary>
    public string ClaimsSecret { get; set; } = string.Empty;

    /// <summary>How long the CRM segment list is cached before being re-fetched.</summary>
    public int SegmentCacheSeconds { get; set; } = 30;
}
