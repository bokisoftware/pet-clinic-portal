using Billing.Api.Infrastructure.Persistence;
using Npgsql;

namespace Billing.UnitTests.Infrastructure;

public sealed class BillingDatabaseTests
{
    [Fact]
    public void Gss_encryption_is_disabled_unless_the_connection_string_asks_for_it()
    {
        var defaulted = new NpgsqlConnectionStringBuilder(
            BillingDatabase.WithoutGssEncryptionByDefault("Host=db;Database=billing;Username=u;Password=p"));
        var explicitMode = new NpgsqlConnectionStringBuilder(
            BillingDatabase.WithoutGssEncryptionByDefault("Host=db;Database=billing;GSS Encryption Mode=Require"));

        defaulted.GssEncryptionMode.ShouldBe(GssEncryptionMode.Disable);
        defaulted.Database.ShouldBe("billing");
        explicitMode.GssEncryptionMode.ShouldBe(GssEncryptionMode.Require);
    }
}
