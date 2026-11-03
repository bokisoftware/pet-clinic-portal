using System.Text.RegularExpressions;

namespace Campaigns.Api.Infrastructure.Mail;

public static class MailpitSnippet
{
    private static readonly TimeSpan MatchTimeout = TimeSpan.FromMilliseconds(200);

    public static string WithoutHeading(string snippet, string from, string subject)
    {
        ArgumentNullException.ThrowIfNull(snippet);
        var text = snippet.Trim();
        string[][] headings = [[from, subject], [subject], [from]];
        foreach (var heading in headings)
        {
            var words = heading
                .SelectMany(part => (part ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries))
                .ToList();
            if (words.Count == 0)
            {
                continue;
            }

            var pattern = "^" + string.Join(@"\s*", words.Select(Regex.Escape)) + @"(?:\s+|$)";
            var match = Regex.Match(text, pattern, RegexOptions.CultureInvariant, MatchTimeout);
            if (match.Success)
            {
                return text[match.Length..];
            }
        }

        return text;
    }
}
