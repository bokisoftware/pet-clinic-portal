using Campaigns.Api.Routing;
using Campaigns.Core.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Campaigns.Api.Controllers;

[ApiController]
[AllowAnonymous]
[ApiExplorerSettings(IgnoreApi = true)]
[Route(ApiRoutes.Prefix + "/" + ApiRoutes.Tracking)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class TrackingController(TrackingService tracking) : ControllerBase
{
    private string UserAgent => Request.Headers.UserAgent.ToString();

    [HttpGet(ApiRoutes.TrackedOpen)]
    public async Task<IActionResult> Open(string token, CancellationToken cancellationToken)
    {
        await tracking.RecordOpenAsync(token, UserAgent, cancellationToken);
        return File(TrackingPages.Pixel, "image/gif");
    }

    [HttpGet(ApiRoutes.TrackedClick)]
    public async Task<IActionResult> Click(string token, string? u, CancellationToken cancellationToken) =>
        Redirect((await tracking.RecordClickAsync(token, u, UserAgent, cancellationToken)).AbsoluteUri);

    [HttpGet(ApiRoutes.Unsubscribe)]
    public async Task<IActionResult> UnsubscribePage(string token, CancellationToken cancellationToken)
    {
        var info = await tracking.FindUnsubscribeAsync(token, cancellationToken);
        if (info is null)
        {
            return Html(TrackingPages.NotFound, StatusCodes.Status404NotFound);
        }

        return Html(info.Unsubscribed ? TrackingPages.Unsubscribed(info.ClinicName) : TrackingPages.Confirm(info.ClinicName, Request.Path));
    }

    [HttpPost(ApiRoutes.Unsubscribe)]
    public async Task<IActionResult> Unsubscribe(string token, CancellationToken cancellationToken)
    {
        var info = await tracking.UnsubscribeAsync(token, cancellationToken);
        return info is null ? Html(TrackingPages.NotFound, StatusCodes.Status404NotFound) : Html(TrackingPages.Unsubscribed(info.ClinicName));
    }

    private static ContentResult Html(string page, int status = StatusCodes.Status200OK) =>
        new() { Content = page, ContentType = TrackingPages.HtmlType, StatusCode = status };
}
