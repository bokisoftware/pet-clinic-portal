using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Billing.Api.Infrastructure.Persistence;

internal sealed class DesignTimeBillingDbContextFactory : IDesignTimeDbContextFactory<BillingDbContext>
{
    public BillingDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<BillingDbContext>();
        BillingDatabase.Configure(options, "Host=localhost;Database=billing;Username=pet_portal;Password=pet_portal");
        return new BillingDbContext(options.Options);
    }
}
