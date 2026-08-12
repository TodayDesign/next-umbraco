using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.DeliveryApi;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Extensions;

namespace MyDockerProject.Authorization;

/// <summary>
///     Wires up content gating: Umbraco's native Public Access, driven by D365 segment claims
///     instead of by Umbraco member sessions.
///     <para>
///         Registered separately from <c>D365Composer</c> on purpose. That one wires up
///         personalisation, this one wires up authorisation, and the whole design depends on not
///         confusing the two.
///     </para>
/// </summary>
public sealed class AccessGroupComposer : IComposer
{
    public void Compose(IUmbracoBuilder builder)
    {
        builder.Services.AddMemoryCache();

        builder.Services.AddSingleton<IAccessGroupMap, AccessGroupMap>();

        // AddUnique REPLACES Umbraco's own RequestMemberAccessService. Registering it any other
        // way would leave both in the container and the built-in one would keep winning, which
        // fails closed (nothing is ever readable) rather than open — but is still wrong.
        builder.Services.AddUnique<IRequestMemberAccessService, D365RequestMemberAccessService>();

        builder
            .AddNotificationHandler<ContentPublishedNotification, AccessGroupCacheInvalidator>()
            .AddNotificationHandler<ContentUnpublishedNotification, AccessGroupCacheInvalidator>()
            .AddNotificationHandler<ContentDeletedNotification, AccessGroupCacheInvalidator>()
            .AddNotificationHandler<MemberGroupSavedNotification, AccessGroupCacheInvalidator>()
            .AddNotificationHandler<MemberGroupDeletedNotification, AccessGroupCacheInvalidator>();
    }
}
