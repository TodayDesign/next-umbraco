using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Umbraco.Cms.Api.Management.Controllers;
using Umbraco.Cms.Api.Management.Routing;
using Umbraco.Cms.Web.Common.Authorization;

namespace MyDockerProject.Personalization.D365;

/// <summary>
///     Exposes the CRM's segment list to the back office so the D365 segment-rule editor can offer
///     current segments.
///     <para>
///         Umbraco proxies the CRM rather than the browser calling it directly: the CRM is a
///         server-to-server dependency that need not be publicly reachable, and this keeps the
///         endpoint behind back-office authentication.
///     </para>
/// </summary>
[ApiController]
[VersionedApiBackOfficeRoute("d365")]
[ApiExplorerSettings(GroupName = "D365")]
[Authorize(Policy = AuthorizationPolicies.BackOfficeAccess)]
public sealed class D365SegmentsController : ManagementApiControllerBase
{
    private readonly ID365Client _client;

    public D365SegmentsController(ID365Client client) => _client = client;

    [HttpGet("segments")]
    [ProducesResponseType(typeof(IEnumerable<D365Segment>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSegments(CancellationToken cancellationToken)
    {
        return Ok(await _client.GetSegmentsAsync(cancellationToken));
    }
}
