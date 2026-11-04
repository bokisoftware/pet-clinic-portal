namespace Campaigns.Application.Seeding;

public sealed record DemoSeedClinic(Guid ClinicId, Guid CreatedBy, IReadOnlyList<DemoSeedCampaign> Campaigns);
