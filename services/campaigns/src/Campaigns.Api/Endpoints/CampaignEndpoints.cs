using System.Security.Claims;
using Campaigns.Api.Auth;
using Campaigns.Api.Mapping;
using Campaigns.Application.Campaigns;
using Campaigns.Contracts.Campaigns;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Campaigns.Api.Endpoints;

public static class CampaignEndpoints
{
    public static RouteGroupBuilder MapCampaignEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        var campaigns = api.MapGroup("/v1/campaigns").WithTags("Campaigns").RequireAuthorization(CampaignsPolicies.Staff);

        campaigns.MapGet("/", ListAsync).WithName("listCampaigns");
        campaigns.MapPost("/", CreateAsync).WithName("createCampaign");
        campaigns.MapGet("/{id:guid}", GetAsync).WithName("getCampaign");
        campaigns.MapPatch("/{id:guid}", UpdateAsync).WithName("updateCampaign");
        campaigns.MapDelete("/{id:guid}", CancelAsync).WithName("cancelCampaign");
        campaigns.MapGet("/{id:guid}/audience-preview", PreviewAsync).WithName("previewCampaignAudience");
        campaigns.MapPost("/{id:guid}/test", TestAsync).WithName("sendCampaignTest");
        campaigns.MapPost("/{id:guid}/send", SendAsync).WithName("sendCampaign");
        campaigns.MapGet("/{id:guid}/stats", StatsAsync).WithName("getCampaignStats");
        api.MapGet("/v1/audience-preview", PreviewAudienceAsync)
            .WithName("previewAudience")
            .WithTags("Campaigns")
            .RequireAuthorization(CampaignsPolicies.Staff);
        return api;
    }

    private static async Task<Ok<CampaignListResponse>> ListAsync(
        ClaimsPrincipal user,
        CampaignService service,
        Guid? clinicId,
        string? status,
        CancellationToken cancellationToken)
    {
        var views = await service.ListAsync(user.ToCaller(), clinicId, status, cancellationToken);
        return TypedResults.Ok(new CampaignListResponse(views.Select(view => view.ToResponse()).ToList()));
    }

    private static async Task<Created<CampaignResponse>> CreateAsync(
        CreateCampaignRequest request,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken)
    {
        var view = await service.CreateAsync(user.ToCaller(), request.ClinicId, request.ToContent(), cancellationToken);
        return TypedResults.Created($"{ApiRoutes.Prefix}/v1/campaigns/{view.Campaign.Id}", view.ToResponse());
    }

    private static async Task<Ok<CampaignResponse>> GetAsync(
        Guid id,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await service.GetAsync(user.ToCaller(), id, cancellationToken)).ToResponse());

    private static async Task<Ok<CampaignResponse>> UpdateAsync(
        Guid id,
        UpdateCampaignRequest request,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await service.UpdateAsync(user.ToCaller(), id, request.ToPatch(), cancellationToken)).ToResponse());

    private static async Task<Ok<CampaignResponse>> CancelAsync(
        Guid id,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await service.CancelAsync(user.ToCaller(), id, cancellationToken)).ToResponse());

    private static async Task<Ok<AudiencePreview>> PreviewAsync(
        Guid id,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok(await service.PreviewAsync(user.ToCaller(), id, cancellationToken));

    private static async Task<Ok<AudiencePreview>> PreviewAudienceAsync(
        Guid? clinicId,
        string[]? species,
        bool? vaccinationDue,
        int? noVisitForMonths,
        bool? upcomingAppointment,
        Guid[]? ownerUserIds,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken)
    {
        var filter = new AudienceFilter
        {
            Species = species,
            VaccinationDue = vaccinationDue,
            NoVisitForMonths = noVisitForMonths,
            UpcomingAppointment = upcomingAppointment,
            OwnerUserIds = ownerUserIds,
        };
        return TypedResults.Ok(await service.PreviewAudienceAsync(user.ToCaller(), clinicId, filter.ToDomain(), cancellationToken));
    }

    private static async Task<Ok<TestSendResult>> TestAsync(
        Guid id,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok(await service.SendTestAsync(user.ToCaller(), id, cancellationToken));

    private static async Task<Ok<CampaignResponse>> SendAsync(
        Guid id,
        SendCampaignRequest? request,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await service.SendAsync(user.ToCaller(), id, request?.ScheduledAt, cancellationToken)).ToResponse());

    private static async Task<Ok<CampaignStats>> StatsAsync(
        Guid id,
        ClaimsPrincipal user,
        CampaignService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok(await service.StatsAsync(user.ToCaller(), id, cancellationToken));
}
