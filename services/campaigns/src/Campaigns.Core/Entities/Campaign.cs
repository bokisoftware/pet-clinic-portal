using Campaigns.Core.Constants;
using PetPortal.Primitives;

namespace Campaigns.Core.Entities;

public sealed class Campaign
{
    public const int MaxClinicNameLength = 200;
    public const int MaxDemoSessionLength = 64;
    public static readonly TimeSpan MaxScheduleAhead = TimeSpan.FromDays(90);

    private Campaign()
    {
        Name = string.Empty;
        Subject = string.Empty;
        Body = string.Empty;
        Audience = AudienceFilter.Everyone;
    }

    public Guid Id { get; private set; }

    public Guid ClinicId { get; private set; }

    public string? ClinicName { get; private set; }

    public string Name { get; private set; }

    public CampaignStatus Status { get; private set; }

    public AudienceFilter Audience { get; private set; }

    public bool InApp { get; private set; }

    public bool Email { get; private set; }

    public string Subject { get; private set; }

    public string Body { get; private set; }

    public string? CtaLabel { get; private set; }

    public string? CtaUrl { get; private set; }

    public DateTimeOffset? ScheduledAt { get; private set; }

    public DateTimeOffset? SentAt { get; private set; }

    public Guid CreatedBy { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public string? DemoSession { get; private set; }

    public bool IsEditable => Status is CampaignStatus.Draft or CampaignStatus.Scheduled;

    public static Campaign Create(Guid clinicId, CampaignContent content, Guid createdBy, string? demoSession, DateTimeOffset now)
    {
        var campaign = new Campaign
        {
            Id = Guid.NewGuid(),
            ClinicId = clinicId,
            Status = CampaignStatus.Draft,
            CreatedBy = createdBy,
            CreatedAt = now,
            DemoSession = demoSession is { Length: > 0 and <= MaxDemoSessionLength } ? demoSession : null,
        };
        campaign.Apply(content.Validated(), now);
        return campaign;
    }

    public CampaignContent Content() => new(Name, Audience, InApp, Email, Subject, Body, CtaLabel, CtaUrl);

    public void Edit(CampaignContent content, DateTimeOffset now)
    {
        EnsureEditable("edited");
        Apply(content.Validated(), now);
    }

    public void Cancel(DateTimeOffset now)
    {
        EnsureEditable("cancelled");
        Status = CampaignStatus.Cancelled;
        ScheduledAt = null;
        UpdatedAt = now;
    }

    public void Schedule(DateTimeOffset at, DateTimeOffset now)
    {
        EnsureEditable("scheduled");
        if (at <= now)
        {
            throw new DomainValidationException("scheduledAt", "Pick a time in the future.");
        }

        if (at - now > MaxScheduleAhead)
        {
            throw new DomainValidationException("scheduledAt", $"Pick a time within {MaxScheduleAhead.TotalDays} days.");
        }

        Status = CampaignStatus.Scheduled;
        ScheduledAt = at;
        UpdatedAt = now;
    }

    public void StartSending(DateTimeOffset now)
    {
        EnsureEditable("sent");
        Status = CampaignStatus.Sending;
        UpdatedAt = now;
    }

    public void RecordClinicName(string? clinicName)
    {
        var trimmed = clinicName?.Trim();
        if (!string.IsNullOrEmpty(trimmed))
        {
            ClinicName = trimmed.Length > MaxClinicNameLength ? trimmed[..MaxClinicNameLength] : trimmed;
        }
    }

    public void MarkSent(DateTimeOffset now)
    {
        if (Status != CampaignStatus.Sending)
        {
            throw new DomainRuleException($"Campaign {Id} is {Status.ToName()}, not sending.");
        }

        Status = CampaignStatus.Sent;
        SentAt = now;
        UpdatedAt = now;
    }

    private void EnsureEditable(string action)
    {
        if (!IsEditable)
        {
            throw new DomainRuleException($"A {Status.ToName()} campaign cannot be {action}; only drafts and scheduled campaigns can.");
        }
    }

    private void Apply(CampaignContent content, DateTimeOffset now)
    {
        Name = content.Name;
        Audience = content.Audience;
        InApp = content.InApp;
        Email = content.Email;
        Subject = content.Subject;
        Body = content.Body;
        CtaLabel = content.CtaLabel;
        CtaUrl = content.CtaUrl;
        UpdatedAt = now;
    }
}

public enum CampaignStatus
{
    Draft,
    Scheduled,
    Sending,
    Sent,
    Cancelled,
}
