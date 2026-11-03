using System.Text.Json;
using System.Text.Json.Serialization;
using Campaigns.Api.Http.Auth;
using Campaigns.Api.Http.Endpoints;
using Campaigns.Api.Http.Errors;
using Campaigns.Api.Http.OpenApi;

namespace Campaigns.Api.Http;

public static class CampaignsHttp
{
    public const string ApiPrefix = "/api/campaigns";

    public static IServiceCollection AddCampaignsHttp(this IServiceCollection services, IConfiguration configuration)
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

    public static WebApplication UseCampaignsHttp(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        app.UseExceptionHandler();
        app.UseStatusCodePages();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapOpenApi(ApiPrefix + "/openapi.json").AllowAnonymous();
        app.MapHealthEndpoints(ApiPrefix);
        app.MapGroup(ApiPrefix)
            .MapCampaignEndpoints()
            .MapDeliveryEndpoints()
            .MapTrackingEndpoints();
        return app;
    }
}
