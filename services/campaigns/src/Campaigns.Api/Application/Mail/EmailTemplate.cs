using System.Globalization;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;

namespace Campaigns.Api.Application.Mail;

public static partial class EmailTemplate
{
    public const string DemoNotice = "This is a demo; no real email was sent.";

    public const string PrimaryColor = "#1f6b62";

    private const string Font = "font-family:Helvetica,Arial,sans-serif;";

    public static IReadOnlyList<string> Paragraphs(string body)
    {
        ArgumentNullException.ThrowIfNull(body);
        return ParagraphBreak().Split(body.Replace("\r\n", "\n", StringComparison.Ordinal).Trim())
            .Select(paragraph => paragraph.Trim())
            .Where(paragraph => paragraph.Length > 0)
            .ToList();
    }

    public static IReadOnlyList<string> LinksIn(string body)
    {
        ArgumentNullException.ThrowIfNull(body);
        return WebLink().Matches(body).Select(match => match.Value).Distinct(StringComparer.Ordinal).ToList();
    }

    public static RenderedEmail Render(EmailContent content, Func<string, string> link)
    {
        ArgumentNullException.ThrowIfNull(content);
        ArgumentNullException.ThrowIfNull(link);
        var html = new StringBuilder();
        var text = new StringBuilder();
        html.Append(CultureInfo.InvariantCulture, $"<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>{Encode(content.Subject)}</title></head>");
        html.Append(CultureInfo.InvariantCulture, $"<body style=\"margin:0;padding:0;background:#f4f5f7;{Font}\">");
        html.Append("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f4f5f7;padding:24px 0;\"><tr><td align=\"center\">");
        html.Append("<table role=\"presentation\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:600px;width:100%;background:#ffffff;border-radius:8px;\">");
        html.Append(CultureInfo.InvariantCulture, $"<tr><td style=\"padding:20px 32px;border-bottom:1px solid #e5e7eb;{Font}font-size:18px;font-weight:600;color:#1f2937;\">{Encode(content.ClinicName)}</td></tr>");
        html.Append("<tr><td style=\"padding:24px 32px;\">");
        html.Append(CultureInfo.InvariantCulture, $"<h1 style=\"margin:0 0 16px;{Font}font-size:22px;font-weight:600;color:#111827;\">{Encode(content.Subject)}</h1>");
        text.AppendLine(content.ClinicName).AppendLine().AppendLine(content.Subject).AppendLine();
        foreach (var paragraph in Paragraphs(content.Body))
        {
            html.Append(CultureInfo.InvariantCulture, $"<p style=\"margin:0 0 16px;{Font}font-size:16px;line-height:1.5;color:#374151;\">{Linkify(paragraph, link)}</p>");
            text.AppendLine(LinkifyText(paragraph, link)).AppendLine();
        }

        if (content.CtaLabel is { } label && content.CtaLink is { } target)
        {
            var href = link(target);
            html.Append(CultureInfo.InvariantCulture, $"<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:24px 0 8px;\"><tr><td bgcolor=\"{PrimaryColor}\" style=\"background:{PrimaryColor};border-radius:6px;\"><a href=\"{Encode(href)}\" style=\"display:inline-block;padding:12px 24px;background:{PrimaryColor};color:#ffffff;text-decoration:none;border-radius:6px;{Font}font-size:16px;font-weight:600;\">{Encode(label)}</a></td></tr></table>");
            text.AppendLine(CultureInfo.InvariantCulture, $"{label}: {href}").AppendLine();
        }

        html.Append("</td></tr>");
        html.Append(CultureInfo.InvariantCulture, $"<tr><td style=\"padding:16px 32px;border-top:1px solid #e5e7eb;{Font}font-size:12px;line-height:1.5;color:#6b7280;\">");
        html.Append(CultureInfo.InvariantCulture, $"Sent by {Encode(content.ClinicName)} through Pet Portal.");
        text.AppendLine("--").AppendLine(CultureInfo.InvariantCulture, $"Sent by {content.ClinicName} through Pet Portal.");
        if (content.Unsubscribe is { } unsubscribe)
        {
            html.Append(CultureInfo.InvariantCulture, $" <a href=\"{Encode(unsubscribe.AbsoluteUri)}\" style=\"color:#6b7280;\">Unsubscribe</a> from this clinic's campaign emails.");
            text.AppendLine(CultureInfo.InvariantCulture, $"Unsubscribe from this clinic's campaign emails: {unsubscribe.AbsoluteUri}");
        }

        if (content.DemoNotice)
        {
            html.Append(CultureInfo.InvariantCulture, $"<br>{DemoNotice}");
            text.AppendLine(DemoNotice);
        }

        html.Append("</td></tr></table>");
        if (content.OpenPixel is { } pixel)
        {
            html.Append(CultureInfo.InvariantCulture, $"<img src=\"{Encode(pixel.AbsoluteUri)}\" width=\"1\" height=\"1\" alt=\"\" style=\"display:block;border:0;\">");
        }

        html.Append("</td></tr></table></body></html>");
        return new RenderedEmail(html.ToString(), text.ToString().TrimEnd() + "\n");
    }

    private static string Encode(string value) => WebUtility.HtmlEncode(value);

    private static string Linkify(string paragraph, Func<string, string> link)
    {
        var html = new StringBuilder();
        var position = 0;
        foreach (Match match in WebLink().Matches(paragraph))
        {
            html.Append(EncodeLines(paragraph[position..match.Index]));
            html.Append(CultureInfo.InvariantCulture, $"<a href=\"{Encode(link(match.Value))}\" style=\"color:{PrimaryColor};\">{Encode(match.Value)}</a>");
            position = match.Index + match.Length;
        }

        html.Append(EncodeLines(paragraph[position..]));
        return html.ToString();
    }

    private static string LinkifyText(string paragraph, Func<string, string> link) =>
        WebLink().Replace(paragraph, match => link(match.Value));

    private static string EncodeLines(string value) => Encode(value).Replace("\n", "<br>", StringComparison.Ordinal);

    [GeneratedRegex(@"\n\s*\n")]
    private static partial Regex ParagraphBreak();

    [GeneratedRegex(@"https?://[^\s<>""']+[^\s<>""'.,;:!?)\]]")]
    private static partial Regex WebLink();
}
