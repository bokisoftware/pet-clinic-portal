using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using PetPortal.Hosting;

namespace Billing.Infrastructure.Data;

internal sealed class DesignTimeBillingDbContextFactory : IDesignTimeDbContextFactory<BillingDbContext>
{
    public BillingDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<BillingDbContext>();
        PostgresDatabase.Configure(options, "Host=localhost;Database=billing;Username=pet_portal;Password=pet_portal");
        return new BillingDbContext(options.Options);
    }
}
