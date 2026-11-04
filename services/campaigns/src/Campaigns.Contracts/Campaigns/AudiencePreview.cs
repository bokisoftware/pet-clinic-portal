namespace Campaigns.Contracts.Campaigns;

public sealed record AudiencePreview(int Count, IReadOnlyList<AudienceSample> Sample);
