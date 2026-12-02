using Campaigns.Core.Entities;

namespace Campaigns.Core.Models;

public sealed record CampaignPatch(
    string? Name,
    AudienceFilter? Audience,
    bool? InApp,
    bool? Email,
    string? Subject,
    string? Body,
    string? CtaLabel,
    string? CtaUrl)
{
    public CampaignContent ApplyTo(CampaignContent current)
    {
        return new CampaignContent(
            Name ?? current.Name,
            Audience ?? current.Audience,
            InApp ?? current.InApp,
            Email ?? current.Email,
            Subject ?? current.Subject,
            Body ?? current.Body,
            CtaLabel ?? current.CtaLabel,
            CtaUrl ?? current.CtaUrl);
    }
}
