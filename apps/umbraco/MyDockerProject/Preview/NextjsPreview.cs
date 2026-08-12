using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Routing;

namespace MyDockerProject.Preview;

/// <summary>
///     Options for the decoupled Next.js preview integration, bound from the "Nextjs"
///     section of appsettings. The secret must match UMBRACO_PREVIEW_SECRET in the Next.js app.
/// </summary>
public sealed class NextjsPreviewOptions
{
    public const string SectionName = "Nextjs";

    /// <summary>
    ///     Origin of the Next.js front-end as the EDITOR'S BROWSER sees it, e.g.
    ///     http://localhost:3000. Used to build the back-office preview link.
    /// </summary>
    public string PreviewUrl { get; set; } = "http://localhost:3000";

    /// <summary>
    ///     Origin of the Next.js front-end as UMBRACO ITSELF sees it, used for the server-to-server
    ///     cache revalidation call (see Revalidation/NextjsRevalidation.cs).
    ///     <para>
    ///         Distinct from <see cref="PreviewUrl" /> on purpose: in Docker "localhost" is the
    ///         Umbraco container, so reusing the browser-facing URL would make every revalidation
    ///         call fail — silently, since publishing must not break when the front end is
    ///         unreachable. Falls back to <see cref="PreviewUrl" /> when unset, which is correct
    ///         when both run on the same host.
    ///     </para>
    /// </summary>
    public string? RevalidateUrl { get; set; }

    /// <summary>The origin to use for server-to-server calls to the front end.</summary>
    public string EffectiveRevalidateUrl
        => string.IsNullOrWhiteSpace(RevalidateUrl) ? PreviewUrl : RevalidateUrl;

    /// <summary>Shared secret the Next.js /api/preview route validates before enabling Draft Mode.</summary>
    public string PreviewSecret { get; set; } = string.Empty;
}

/// <summary>
///     A URL provider that generates the back-office "Preview" URL for the decoupled Next.js
///     front-end instead of Umbraco's built-in /umbraco/preview renderer (which does not exist
///     in a headless setup). Only the preview URL is provided here — content routing URLs are
///     left to Umbraco's default provider.
/// </summary>
public sealed class NextjsPreviewUrlProvider : IUrlProvider
{
    public const string ProviderAlias = "nextjsPreview";

    private readonly NextjsPreviewOptions _options;

    public NextjsPreviewUrlProvider(IOptions<NextjsPreviewOptions> options)
        => _options = options.Value;

    public string Alias => ProviderAlias;

    // Routing URLs are handled by Umbraco's default provider; return null so this provider
    // is skipped when resolving content/other URLs (e.g. Delivery API route paths).
    public UrlInfo? GetUrl(IPublishedContent content, UrlMode mode, string? culture, Uri current) => null;

    public IEnumerable<UrlInfo> GetOtherUrls(int id, Uri current) => Enumerable.Empty<UrlInfo>();

    public Task<UrlInfo?> GetPreviewUrlAsync(IContent content, string? culture, string? segment)
    {
        var baseUrl = _options.PreviewUrl.TrimEnd('/');

        var query = new List<string>
        {
            $"secret={Uri.EscapeDataString(_options.PreviewSecret)}",
            $"id={content.Key}",
        };

        if (!string.IsNullOrEmpty(culture))
        {
            query.Add($"culture={Uri.EscapeDataString(culture)}");
        }

        // Forward the segment the editor is previewing (for Engage personalisation variants
        // this is an alias such as "engage_personalization_1"). The Next.js app turns it into
        // a `Forced-Segment` header so the Delivery API returns that specific variant rather
        // than resolving one from visitor/member context. Without this, an editor previewing a
        // personalised variant would always be shown the default.
        if (!string.IsNullOrEmpty(segment))
        {
            query.Add($"segment={Uri.EscapeDataString(segment)}");
        }

        var url = $"{baseUrl}/api/preview?{string.Join("&", query)}";

        // isExternal: true tells the back-office to open the absolute URL directly and to
        // NOT initiate Umbraco's internal (cookie-based) preview session — the Next.js app
        // manages its own Draft Mode instead.
        return Task.FromResult<UrlInfo?>(UrlInfo.AsUrl(url, Alias, culture, isExternal: true));
    }
}

public sealed class NextjsPreviewComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.Configure<NextjsPreviewOptions>(
            builder.Config.GetSection(NextjsPreviewOptions.SectionName));

        builder.AddUrlProvider<NextjsPreviewUrlProvider>();
    }
}
