using System.Net;
using Campaigns.Api.Application.Tracking;
using Microsoft.Net.Http.Headers;

namespace Campaigns.Api.Http.Endpoints;

public static class TrackingEndpoints
{
    public static readonly byte[] Pixel = Convert.FromBase64String("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7");

    private const string HtmlType = "text/html; charset=utf-8";

    public static RouteGroupBuilder MapTrackingEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        var tracking = api.MapGroup("/t").AllowAnonymous().ExcludeFromDescription();
        tracking.MapGet("/o/{token}.gif", OpenAsync);
        tracking.MapGet("/c/{token}", ClickAsync);
        tracking.MapGet("/u/{token}", UnsubscribePageAsync);
        tracking.MapPost("/u/{token}", UnsubscribeAsync).DisableAntiforgery();
        return api;
    }

    public static string Page(string title, string message, string? formAction = null)
    {
        var form = formAction is null
            ? string.Empty
            : $"<form method=\"post\" action=\"{WebUtility.HtmlEncode(formAction)}\"><button type=\"submit\" style=\"padding:10px 20px;font-size:16px;font-weight:600;border:0;border-radius:6px;background:#2563eb;color:#fff;cursor:pointer;\">Unsubscribe</button></form>";
        return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
            + $"<title>{WebUtility.HtmlEncode(title)}</title></head>"
            + "<body style=\"margin:0;padding:48px 16px;background:#f4f5f7;font-family:Helvetica,Arial,sans-serif;color:#1f2937;\">"
            + "<main style=\"max-width:480px;margin:0 auto;background:#fff;border-radius:8px;padding:32px;\">"
            + $"<h1 style=\"margin:0 0 12px;font-size:22px;font-weight:600;\">{WebUtility.HtmlEncode(title)}</h1>"
            + $"<p style=\"margin:0 0 20px;font-size:16px;line-height:1.5;\">{WebUtility.HtmlEncode(message)}</p>{form}</main></body></html>";
    }

    private static async Task<IResult> OpenAsync(string token, HttpContext context, TrackingService service, CancellationToken cancellationToken)
    {
        await service.RecordOpenAsync(token, context.Request.Headers.UserAgent.ToString(), cancellationToken);
        NoStore(context);
        return Results.Bytes(Pixel, "image/gif");
    }

    private static async Task<IResult> ClickAsync(string token, string? u, HttpContext context, TrackingService service, CancellationToken cancellationToken)
    {
        var target = await service.RecordClickAsync(token, u, context.Request.Headers.UserAgent.ToString(), cancellationToken);
        NoStore(context);
        return Results.Redirect(target.AbsoluteUri);
    }

    private static async Task<IResult> UnsubscribePageAsync(string token, HttpContext context, TrackingService service, CancellationToken cancellationToken)
    {
        var info = await service.FindUnsubscribeAsync(token, cancellationToken);
        NoStore(context);
        if (info is null)
        {
            return Results.Content(Page("Link not found", "This unsubscribe link is not valid."), HtmlType, statusCode: StatusCodes.Status404NotFound);
        }

        return info.Unsubscribed
            ? Results.Content(Page("You are unsubscribed", $"You get no more campaign emails from {info.ClinicName}."), HtmlType)
            : Results.Content(
                Page("Unsubscribe", $"Stop campaign emails from {info.ClinicName}? Appointment and invoice emails still arrive.", context.Request.Path),
                HtmlType);
    }

    private static async Task<IResult> UnsubscribeAsync(string token, HttpContext context, TrackingService service, CancellationToken cancellationToken)
    {
        var info = await service.UnsubscribeAsync(token, cancellationToken);
        NoStore(context);
        return info is null
            ? Results.Content(Page("Link not found", "This unsubscribe link is not valid."), HtmlType, statusCode: StatusCodes.Status404NotFound)
            : Results.Content(Page("You are unsubscribed", $"You get no more campaign emails from {info.ClinicName}."), HtmlType);
    }

    private static void NoStore(HttpContext context)
    {
        context.Response.Headers[HeaderNames.CacheControl] = "no-store, no-cache, must-revalidate, max-age=0";
        context.Response.Headers[HeaderNames.Pragma] = "no-cache";
    }
}
