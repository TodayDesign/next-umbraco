using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Engage.Infrastructure.Personalization.Segments.Rules;

namespace MyDockerProject.Personalization.D365;

/// <summary>
///     Wires up the D365 personalisation integration.
/// </summary>
public sealed class D365Composer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.Configure<D365Options>(
            builder.Config.GetSection(D365Options.SectionName));

        builder.Services.AddMemoryCache();
        builder.Services.AddHttpContextAccessor();

        builder.Services.AddHttpClient<ID365Client, D365Client>((provider, client) =>
        {
            var options = provider.GetRequiredService<IOptions<D365Options>>().Value;
            client.BaseAddress = new Uri(options.BaseUrl.TrimEnd('/'));
            // The CRM sits on the render path, so fail fast rather than hold a page open.
            client.Timeout = TimeSpan.FromSeconds(5);
        });

        builder.Services.AddSingleton<IMemberClaimsReader, MemberClaimsReader>();

        // Engage resolves rule factories as IEnumerable<ISegmentRuleFactory> from the container
        // (see Umbraco.Engage.Web SegmentDtoMapper), so a plain DI registration is enough — there
        // is no collection builder for segment rules. The matching describer implements
        // IDiscoverable and is found without registration.
        builder.Services.AddSingleton<ISegmentRuleFactory, D365SegmentRuleFactory>();
    }
}
