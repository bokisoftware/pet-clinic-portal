using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;

namespace Campaigns.Infrastructure.Persistence;

internal sealed class DesignTimeCampaignsDbContextFactory : IDesignTimeDbContextFactory<CampaignsDbContext>
{
    public CampaignsDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<CampaignsDbContext>();
        PostgresDatabase.Configure(options, "Host=localhost;Database=campaigns;Username=pet_portal;Password=pet_portal");
        return new CampaignsDbContext(options.Options);
    }
}
