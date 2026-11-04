namespace Campaigns.Domain.Campaigns;

public sealed record CampaignContent(
    string Name,
    AudienceFilter Audience,
    bool InApp,
    bool Email,
    string Subject,
    string Body,
    string? CtaLabel,
    string? CtaUrl)
{
    public const int MaxNameLength = 120;
    public const int MaxSubjectLength = 200;
    public const int MaxBodyLength = 5000;
    public const int MaxCtaLabelLength = 40;
    public const int MaxCtaUrlLength = 2000;

    public CampaignContent Validated()
    {
        ArgumentNullException.ThrowIfNull(Audience);
        var errors = new Dictionary<string, string[]>();
        var name = Required(Name, "name", MaxNameLength, errors);
        var subject = Required(Subject, "subject", MaxSubjectLength, errors);
        var body = Required(Body?.Replace("\r\n", "\n", StringComparison.Ordinal), "body", MaxBodyLength, errors);
        var ctaLabel = Optional(CtaLabel);
        var ctaUrl = Optional(CtaUrl);
        if (!InApp && !Email)
        {
            errors["channels"] = ["Choose in-app, email or both."];
        }

        if ((ctaLabel is null) != (ctaUrl is null))
        {
            errors[ctaLabel is null ? "ctaLabel" : "ctaUrl"] = ["A call to action needs both a label and a link."];
        }

        if (ctaLabel is { Length: > MaxCtaLabelLength })
        {
            errors["ctaLabel"] = [$"Use at most {MaxCtaLabelLength} characters."];
        }

        if (ctaUrl is not null && !IsAllowedLink(ctaUrl))
        {
            errors["ctaUrl"] = ["Use an absolute https link or a path inside the app that starts with /."];
        }

        AudienceFilter audience;
        try
        {
            audience = Audience.Normalized();
        }
        catch (DomainValidationException exception)
        {
            foreach (var (field, messages) in exception.Errors)
            {
                errors[field] = messages;
            }

            audience = Audience;
        }

        if (errors.Count > 0)
        {
            throw new DomainValidationException(errors);
        }

        return this with { Name = name, Subject = subject, Body = body, CtaLabel = ctaLabel, CtaUrl = ctaUrl, Audience = audience };
    }

    public static bool IsAppPath(string link) =>
        link.StartsWith('/') && !link.StartsWith("//", StringComparison.Ordinal) && !link.Contains('\\', StringComparison.Ordinal);

    public static bool IsAllowedLink(string link)
    {
        ArgumentNullException.ThrowIfNull(link);
        if (link.Length > MaxCtaUrlLength || link.Any(char.IsWhiteSpace))
        {
            return false;
        }

        return IsAppPath(link)
            || (Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps && !string.IsNullOrEmpty(uri.Host));
    }

    private static string Required(string? value, string field, int maxLength, Dictionary<string, string[]> errors)
    {
        var trimmed = value?.Trim() ?? string.Empty;
        if (trimmed.Length == 0)
        {
            errors[field] = ["Required."];
        }
        else if (trimmed.Length > maxLength)
        {
            errors[field] = [$"Use at most {maxLength} characters."];
        }

        return trimmed;
    }

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
