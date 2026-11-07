using Campaigns.Api.Auth;
using Campaigns.Api.Endpoints;
using Campaigns.Api.Errors;
using PetPortal.Hosting.AspNetCore.Endpoints;

namespace Campaigns.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddCampaignsApi(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddServiceApi<CampaignsExceptionHandler>(configuration, "Pet Portal campaigns").AddCampaignsPolicies();
        return services;
    }

    public static WebApplication UseCampaignsApi(this WebApplication app)
    {
        app.MapServiceApi(
                ApiRoutes.Prefix,
                StatusCodes.Status401Unauthorized,
                StatusCodes.Status403Forbidden,
                StatusCodes.Status404NotFound,
                StatusCodes.Status409Conflict,
                StatusCodes.Status422UnprocessableEntity,
                StatusCodes.Status429TooManyRequests,
                StatusCodes.Status502BadGateway)
            .MapCampaignEndpoints()
            .MapDeliveryEndpoints()
            .MapTrackingEndpoints();
        return app;
    }
}
