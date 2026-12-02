using System.Net.Mime;
using Campaigns.Api.Auth;
using Campaigns.Api.Routing;
using Campaigns.Core.Dtos;
using Campaigns.Core.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Campaigns.Api.Controllers;

[Tags("Deliveries")]
public sealed class DeliveriesController(TrackingService tracking) : CampaignsControllerBase
{
    [HttpPost(ApiRoutes.DeliveryClick, Name = OperationNames.RecordDeliveryClick)]
    [Consumes(MediaTypeNames.Application.Json)]
    [Authorize(Policy = CampaignsPolicies.AnyUser)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RecordDeliveryClick(Guid id, DeliveryClickRequest? request, CancellationToken cancellationToken)
    {
        await tracking.RecordInAppClickAsync(User.ToCaller(), id, request?.Link, cancellationToken);
        return NoContent();
    }
}
