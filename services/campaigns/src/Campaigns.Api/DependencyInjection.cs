using System.Text.Json;
using System.Text.Json.Serialization;
using Campaigns.Api.Auth;
using Campaigns.Api.Endpoints;
using Campaigns.Api.Errors;
using PetPortal.BuildingBlocks.Api.Endpoints;
using PetPortal.BuildingBlocks.Api.OpenApi;

namespace Campaigns.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddCampaignsApi(this IServiceCollection services, IConfiguration configuration)
    {
        services.ConfigureHttpJsonOptions(options =>
        {
            options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
            options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
        });
        services.AddProblemDetails();
        services.AddExceptionHandler<CampaignsExceptionHandler>();
        services.AddCampaignsAuthentication(configuration);
        services.AddOpenApi(options => options.AddDocumentTransformer<BearerSecurityTransformer>());
        return services;
    }

    public static WebApplication UseCampaignsApi(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        app.UseExceptionHandler();
        app.UseStatusCodePages();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapOpenApi(ApiRoutes.Prefix + "/openapi.json").AllowAnonymous();
        app.MapHealthEndpoints(ApiRoutes.Prefix);
        app.MapGroup(ApiRoutes.Prefix)
            .ProducesProblems(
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
