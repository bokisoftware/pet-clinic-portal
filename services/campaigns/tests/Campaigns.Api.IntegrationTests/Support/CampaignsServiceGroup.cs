namespace Campaigns.Api.IntegrationTests.Support;

[CollectionDefinition(Name)]
public sealed class CampaignsServiceGroup : ICollectionFixture<CampaignsServiceFixture>
{
    public const string Name = "campaigns service";
}
