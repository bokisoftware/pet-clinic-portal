namespace Campaigns.Contracts.Campaigns;

public sealed record AudiencePreviewRequest(Guid? ClinicId, AudienceFilter? Audience);
