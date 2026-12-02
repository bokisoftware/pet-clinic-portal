using System.Net;

namespace Campaigns.Api.Controllers;

public static class TrackingPages
{
    public const string HtmlType = "text/html; charset=utf-8";

    public static readonly byte[] Pixel = Convert.FromBase64String("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7");

    public static string NotFound => Page("Link not found", "This unsubscribe link is not valid.");

    public static string Unsubscribed(string clinicName) =>
        Page("You are unsubscribed", $"You get no more campaign emails from {clinicName}.");

    public static string Confirm(string clinicName, string formAction) =>
        Page("Unsubscribe", $"Stop campaign emails from {clinicName}? Appointment and invoice emails still arrive.", formAction);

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
}
