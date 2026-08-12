using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Text;
using System.Text.Json;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Routing;
using Umbraco.Cms.Core.Events;
using MyDockerProject.Preview;

namespace MyDockerProject.Revalidation;

/// <summary>
///     Tells the Next.js app to drop its cached copy of content when something is published or
///     unpublished.
///     <para>
///         This is what makes the front end's published cache layer safe to keep for days: it is
///         invalidated on publish rather than expiring on a timer. Without it, an editor's change
///         would not appear until the cache window elapsed.
///     </para>
///     <para>
///         Implemented as a notification handler rather than an Umbraco webhook because a webhook
///         is a database record created in the back office — invisible to git and absent on a fresh
///         clone. The rest of this project's configuration is reproducible from the repository (see
///         the Engage seed script), and cache invalidation is too important to leave to a row
///         somebody has to remember to recreate.
///     </para>
/// </summary>
public sealed class NextjsRevalidationHandler :
    INotificationAsyncHandler<ContentPublishedNotification>,
    INotificationAsyncHandler<ContentUnpublishedNotification>
{
    public const string HttpClientName = "nextjs-revalidation";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<NextjsRevalidationHandler> _logger;
    private readonly NextjsPreviewOptions _options;
    private readonly IPublishedUrlProvider _urlProvider;

    public NextjsRevalidationHandler(
        IHttpClientFactory httpClientFactory,
        IOptions<NextjsPreviewOptions> options,
        IPublishedUrlProvider urlProvider,
        ILogger<NextjsRevalidationHandler> logger)
    {
        _httpClientFactory = httpClientFactory;
        _options = options.Value;
        _urlProvider = urlProvider;
        _logger = logger;
    }

    public Task HandleAsync(ContentPublishedNotification notification, CancellationToken cancellationToken)
        => RevalidateAsync(notification.PublishedEntities, cancellationToken);

    public Task HandleAsync(ContentUnpublishedNotification notification, CancellationToken cancellationToken)
        => RevalidateAsync(notification.UnpublishedEntities, cancellationToken);

    private async Task RevalidateAsync(
        IEnumerable<IContent> entities,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_options.PreviewSecret))
        {
            // Fail loudly rather than silently leaving the front end stale: an unset secret means
            // every publish from now on is invisible to visitors.
            _logger.LogWarning(
                "Nextjs:PreviewSecret is not set — skipping cache revalidation. Published content "
                    + "will not appear on the front end until its cache entry expires.");
            return;
        }

        foreach (var entity in entities)
        {
            await PostAsync(entity, cancellationToken);
        }
    }

    private async Task PostAsync(IContent entity, CancellationToken cancellationToken)
    {
        // EffectiveRevalidateUrl, not PreviewUrl: this call is made by Umbraco, not by the editor's
        // browser, and inside Docker "localhost" is this container.
        var endpoint = $"{_options.EffectiveRevalidateUrl.TrimEnd('/')}/api/revalidate";

        // A path lets the front end invalidate just this page rather than every cached page. It is
        // best-effort: immediately after publish the URL provider can still be catching up, and an
        // unroutable node (a block under the Settings root) has no URL at all. Either way the
        // front end falls back to its coarse tags, so a missing path costs precision, not
        // correctness.
        var payload = new Dictionary<string, object?>
        {
            ["url"] = TryGetUrl(entity),
        };

        try
        {
            var client = _httpClientFactory.CreateClient(HttpClientName);

            using var content = new StringContent(
                JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            content.Headers.Add("x-revalidate-secret", _options.PreviewSecret);

            using var response = await client.PostAsync(endpoint, content, cancellationToken);

            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation(
                    "Revalidated Next.js cache for {ContentName} (url {Url}).",
                    entity.Name, payload["url"] ?? "(none)");
            }
            else
            {
                _logger.LogWarning(
                    "Next.js revalidation for {ContentName} returned {StatusCode}.",
                    entity.Name, (int)response.StatusCode);
            }
        }
        catch (Exception ex)
        {
            // The front end being down must never make publishing fail in the back office.
            _logger.LogWarning(
                ex, "Could not reach the Next.js revalidation endpoint at {Endpoint}.", endpoint);
        }
    }

    private string? TryGetUrl(IContent entity)
    {
        try
        {
            var url = _urlProvider.GetUrl(entity.Key, UrlMode.Relative);

            // Umbraco returns "#" for content it cannot route.
            return string.IsNullOrWhiteSpace(url) || url == "#" ? null : url;
        }
        catch
        {
            return null;
        }
    }
}

public sealed class NextjsRevalidationComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        // NextjsPreviewOptions is already bound by NextjsPreviewComposer; binding is idempotent, and
        // repeating it here keeps this feature working if the preview composer is ever removed.
        builder.Services.Configure<NextjsPreviewOptions>(
            builder.Config.GetSection(NextjsPreviewOptions.SectionName));

        // A short timeout: publishing should not hang in the back office waiting on the front end.
        builder.Services
            .AddHttpClient(NextjsRevalidationHandler.HttpClientName)
            .ConfigureHttpClient(client => client.Timeout = TimeSpan.FromSeconds(5));

        builder.AddNotificationAsyncHandler<
            ContentPublishedNotification, NextjsRevalidationHandler>();
        builder.AddNotificationAsyncHandler<
            ContentUnpublishedNotification, NextjsRevalidationHandler>();
    }
}
