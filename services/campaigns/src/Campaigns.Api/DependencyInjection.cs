using Campaigns.Api.Auth;
using Campaigns.Api.Routing;
using PetPortal.Hosting.AspNetCore;
using PetPortal.Hosting.AspNetCore.Endpoints;

namespace Campaigns.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddCampaignsApi(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddServiceApi<CampaignsExceptionHandler>(configuration, "Pet Portal campaigns").AddCampaignsPolicies();
        services.AddServiceControllers();
        return services;
    }

    public static WebApplication UseCampaignsApi(this WebApplication app)
    {
        app.UseServiceApi(ApiRoutes.Prefix);
        app.MapControllers();
        return app;
    }
}
