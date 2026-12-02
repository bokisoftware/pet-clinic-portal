using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using PetPortal.Hosting;

namespace Campaigns.Infrastructure.Data;

internal sealed class DesignTimeCampaignsDbContextFactory : IDesignTimeDbContextFactory<CampaignsDbContext>
{
    public CampaignsDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<CampaignsDbContext>();
        PostgresDatabase.Configure(options, "Host=localhost;Database=campaigns;Username=pet_portal;Password=pet_portal");
        return new CampaignsDbContext(options.Options);
    }
}
