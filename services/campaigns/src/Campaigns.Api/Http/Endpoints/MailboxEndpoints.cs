using System.Security.Claims;
using Campaigns.Api.Application.Mailbox;
using Campaigns.Api.Application.Tracking;
using Campaigns.Api.Http.Auth;
using Campaigns.Api.Http.Contracts;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Campaigns.Api.Http.Endpoints;

public static class MailboxEndpoints
{
    public static RouteGroupBuilder MapMailboxEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        var mailbox = api.MapGroup("/v1/mailbox").WithTags("Mailbox").RequireAuthorization(CampaignsPolicies.AnyUser);
        mailbox.MapGet("/", ListAsync).WithName("ListMailbox");
        mailbox.MapGet("/{id}", OpenAsync).WithName("OpenMailboxMessage");
        api.MapPost("/v1/deliveries/{id:guid}/click", ClickAsync)
            .WithTags("Deliveries")
            .WithName("RecordDeliveryClick")
            .RequireAuthorization(CampaignsPolicies.AnyUser);
        return api;
    }

    private static async Task<Ok<MailboxListResponse>> ListAsync(
        ClaimsPrincipal user,
        MailboxService service,
        CancellationToken cancellationToken)
    {
        var items = await service.ListAsync(user.ToCaller(), cancellationToken);
        return TypedResults.Ok(new MailboxListResponse(items.Select(item => item.ToItem()).ToList()));
    }

    private static async Task<Ok<MailboxMessageResponse>> OpenAsync(
        string id,
        ClaimsPrincipal user,
        MailboxService service,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await service.OpenAsync(user.ToCaller(), id, cancellationToken)).ToResponse());

    private static async Task<NoContent> ClickAsync(
        Guid id,
        DeliveryClickRequest? request,
        ClaimsPrincipal user,
        TrackingService service,
        CancellationToken cancellationToken)
    {
        await service.RecordInAppClickAsync(user.ToCaller(), id, request?.Link, cancellationToken);
        return TypedResults.NoContent();
    }
}
