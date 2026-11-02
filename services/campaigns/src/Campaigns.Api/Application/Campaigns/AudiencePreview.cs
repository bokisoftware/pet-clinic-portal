namespace Campaigns.Api.Application.Campaigns;

public sealed record AudiencePreview(int Count, IReadOnlyList<AudienceSample> Sample);

public sealed record AudienceSample(string DisplayName, string Email);
