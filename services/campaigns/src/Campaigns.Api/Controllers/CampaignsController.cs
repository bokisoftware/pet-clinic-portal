using System.Net.Mime;
using Campaigns.Api.Auth;
using Campaigns.Api.Routing;
using Campaigns.Core.Dtos;
using Campaigns.Core.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Campaigns.Api.Controllers;

[Tags("Campaigns")]
[Authorize(Policy = CampaignsPolicies.Staff)]
public sealed class CampaignsController(
    CampaignService campaigns,
    AudiencePreviewService previews,
    CampaignSendService sending,
    CampaignTestSendService testSending,
    CampaignStatsService stats) : CampaignsControllerBase
{
    [HttpGet(ApiRoutes.Campaigns, Name = OperationNames.ListCampaigns)]
    [ProducesResponseType<CampaignListResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<CampaignListResponse>> ListCampaigns(Guid? clinicId, string? status, CancellationToken cancellationToken)
    {
        var views = await campaigns.ListAsync(User.ToCaller(), clinicId, status, cancellationToken);
        return new CampaignListResponse(views.Select(view => view.ToResponse()).ToList());
    }

    [HttpPost(ApiRoutes.Campaigns, Name = OperationNames.CreateCampaign)]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType<CampaignResponse>(StatusCodes.Status201Created, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<CampaignResponse>> CreateCampaign(CreateCampaignRequest request, CancellationToken cancellationToken)
    {
        var view = await campaigns.CreateAsync(User.ToCaller(), request.ClinicId, request.ToContent(), cancellationToken);
        return Created($"{ApiRoutes.Prefix}/{ApiRoutes.Campaigns}/{view.Campaign.Id}", view.ToResponse());
    }

    [HttpGet(ApiRoutes.Campaign, Name = OperationNames.GetCampaign)]
    [ProducesResponseType<CampaignResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<CampaignResponse>> GetCampaign(Guid id, CancellationToken cancellationToken) =>
        (await campaigns.GetAsync(User.ToCaller(), id, cancellationToken)).ToResponse();

    [HttpPatch(ApiRoutes.Campaign, Name = OperationNames.UpdateCampaign)]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType<CampaignResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<CampaignResponse>> UpdateCampaign(Guid id, UpdateCampaignRequest request, CancellationToken cancellationToken) =>
        (await campaigns.UpdateAsync(User.ToCaller(), id, request.ToPatch(), cancellationToken)).ToResponse();

    [HttpDelete(ApiRoutes.Campaign, Name = OperationNames.CancelCampaign)]
    [ProducesResponseType<CampaignResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<CampaignResponse>> CancelCampaign(Guid id, CancellationToken cancellationToken) =>
        (await campaigns.CancelAsync(User.ToCaller(), id, cancellationToken)).ToResponse();

    [HttpGet(ApiRoutes.CampaignAudiencePreview, Name = OperationNames.PreviewCampaignAudience)]
    [ProducesResponseType<AudiencePreview>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<AudiencePreview>> PreviewCampaignAudience(Guid id, CancellationToken cancellationToken) =>
        await previews.OfCampaignAsync(User.ToCaller(), id, cancellationToken);

    [HttpPost(ApiRoutes.CampaignTest, Name = OperationNames.SendCampaignTest)]
    [ProducesResponseType<TestSendResult>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<TestSendResult>> SendCampaignTest(Guid id, CancellationToken cancellationToken) =>
        await testSending.SendAsync(User.ToCaller(), id, cancellationToken);

    [HttpPost(ApiRoutes.CampaignSend, Name = OperationNames.SendCampaign)]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType<CampaignResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<CampaignResponse>> SendCampaign(Guid id, SendCampaignRequest? request, CancellationToken cancellationToken) =>
        (await sending.SendAsync(User.ToCaller(), id, request?.ScheduledAt, cancellationToken)).ToResponse();

    [HttpGet(ApiRoutes.CampaignStats, Name = OperationNames.GetCampaignStats)]
    [ProducesResponseType<CampaignStats>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<CampaignStats>> GetCampaignStats(Guid id, CancellationToken cancellationToken) =>
        await stats.GetAsync(User.ToCaller(), id, cancellationToken);

    [HttpGet(ApiRoutes.AudiencePreview, Name = OperationNames.PreviewAudience)]
    [ProducesResponseType<AudiencePreview>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<AudiencePreview>> PreviewAudience([FromQuery] AudiencePreviewQuery query, CancellationToken cancellationToken) =>
        await previews.OfFilterAsync(User.ToCaller(), query.ClinicId, query.ToFilter(), cancellationToken);
}
