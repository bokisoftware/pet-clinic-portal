namespace Billing.Api.IntegrationTests.Support;

[CollectionDefinition(Name)]
public sealed class BillingServiceGroup : ICollectionFixture<BillingServiceFixture>
{
    public const string Name = "billing service";
}
