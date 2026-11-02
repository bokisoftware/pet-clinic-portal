using Campaigns.Api.Infrastructure.Persistence;
using Npgsql;

namespace Campaigns.UnitTests.Infrastructure;

public sealed class CampaignsDatabaseTests
{
    [Fact]
    public void Gss_encryption_is_disabled_unless_the_connection_string_asks_for_it()
    {
        var defaulted = new NpgsqlConnectionStringBuilder(
            CampaignsDatabase.WithoutGssEncryptionByDefault("Host=db;Database=campaigns;Username=u;Password=p"));
        var explicitMode = new NpgsqlConnectionStringBuilder(
            CampaignsDatabase.WithoutGssEncryptionByDefault("Host=db;Database=campaigns;GSS Encryption Mode=Require"));

        defaulted.GssEncryptionMode.ShouldBe(GssEncryptionMode.Disable);
        defaulted.Database.ShouldBe("campaigns");
        explicitMode.GssEncryptionMode.ShouldBe(GssEncryptionMode.Require);
    }
}
