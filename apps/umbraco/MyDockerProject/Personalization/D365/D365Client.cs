using System.Net.Http.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace MyDockerProject.Personalization.D365;

/// <summary>A segment as defined in D365. <see cref="Code" /> is what segment rules store.</summary>
public sealed record D365Segment(string Code, string Name, string Description);

public interface ID365Client
{
    /// <summary>
    ///     Every segment currently defined in the CRM. Read through on demand rather than synced,
    ///     so a segment added in D365 becomes selectable in Engage's segment builder without any
    ///     change here — which is the property this integration exists to demonstrate.
    /// </summary>
    Task<IReadOnlyList<D365Segment>> GetSegmentsAsync(CancellationToken cancellationToken = default);
}

public sealed class D365Client : ID365Client
{
    private const string SegmentsCacheKey = "d365:segments";

    private readonly HttpClient _httpClient;
    private readonly IMemoryCache _cache;
    private readonly D365Options _options;
    private readonly ILogger<D365Client> _logger;

    public D365Client(
        HttpClient httpClient,
        IMemoryCache cache,
        IOptions<D365Options> options,
        ILogger<D365Client> logger)
    {
        _httpClient = httpClient;
        _cache = cache;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<IReadOnlyList<D365Segment>> GetSegmentsAsync(
        CancellationToken cancellationToken = default)
    {
        if (_cache.TryGetValue(SegmentsCacheKey, out IReadOnlyList<D365Segment>? cached)
            && cached is not null)
        {
            return cached;
        }

        try
        {
            var segments = await _httpClient.GetFromJsonAsync<List<D365Segment>>(
                "/api/segments", cancellationToken);

            var result = (IReadOnlyList<D365Segment>?)segments ?? [];
            _cache.Set(
                SegmentsCacheKey,
                result,
                TimeSpan.FromSeconds(_options.SegmentCacheSeconds));
            return result;
        }
        catch (Exception ex)
        {
            // A CRM outage must not break the back office or content delivery. Callers treat an
            // empty list as "cannot verify", which is why stale-reference detection is reported
            // separately rather than inferred from emptiness.
            _logger.LogWarning(ex, "Could not read segments from D365 at {BaseUrl}", _options.BaseUrl);
            return [];
        }
    }
}
