using Npgsql;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;

namespace PetPortal.BuildingBlocks.Infrastructure.Tests.Persistence;

public sealed class PostgresDatabaseTests
{
    [Fact]
    public void Gss_encryption_is_disabled_unless_the_connection_string_asks_for_it()
    {
        var defaulted = new NpgsqlConnectionStringBuilder(
            PostgresDatabase.WithoutGssEncryptionByDefault("Host=db;Database=billing;Username=u;Password=p"));
        var explicitMode = new NpgsqlConnectionStringBuilder(
            PostgresDatabase.WithoutGssEncryptionByDefault("Host=db;Database=billing;GSS Encryption Mode=Require"));

        defaulted.GssEncryptionMode.ShouldBe(GssEncryptionMode.Disable);
        defaulted.Database.ShouldBe("billing");
        explicitMode.GssEncryptionMode.ShouldBe(GssEncryptionMode.Require);
    }
}
