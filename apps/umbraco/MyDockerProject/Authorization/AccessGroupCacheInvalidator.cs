using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Notifications;

namespace MyDockerProject.Authorization;

/// <summary>
///     Drops the cached access-group mapping whenever the content or member groups it is built
///     from change, so an editor's change to who-can-read-what takes effect on the next request
///     rather than when a cache window happens to elapse.
/// </summary>
public sealed class AccessGroupCacheInvalidator :
    INotificationHandler<ContentPublishedNotification>,
    INotificationHandler<ContentUnpublishedNotification>,
    INotificationHandler<ContentDeletedNotification>,
    INotificationHandler<MemberGroupSavedNotification>,
    INotificationHandler<MemberGroupDeletedNotification>
{
    private readonly IAccessGroupMap _accessGroupMap;

    public AccessGroupCacheInvalidator(IAccessGroupMap accessGroupMap)
    {
        _accessGroupMap = accessGroupMap;
    }

    // Not filtered to the accessGroup doctype: the map is cheap to rebuild, and a filter is one
    // more thing to get wrong in the direction of serving a stale gate.
    public void Handle(ContentPublishedNotification notification) => _accessGroupMap.Invalidate();

    public void Handle(ContentUnpublishedNotification notification) => _accessGroupMap.Invalidate();

    public void Handle(ContentDeletedNotification notification) => _accessGroupMap.Invalidate();

    // A renamed group changes the names that Public Access rules are matched against.
    public void Handle(MemberGroupSavedNotification notification) => _accessGroupMap.Invalidate();

    public void Handle(MemberGroupDeletedNotification notification) => _accessGroupMap.Invalidate();
}
