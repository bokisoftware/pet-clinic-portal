using System.Text.Json;
using System.Text.Json.Serialization;
using Billing.Api.Auth;
using Billing.Api.Endpoints;
using Billing.Api.Errors;
using PetPortal.Hosting.AspNetCore.Endpoints;
using PetPortal.Hosting.AspNetCore.OpenApi;
using PetPortal.Hosting.AspNetCore.Problems;

namespace Billing.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddBillingApi(this IServiceCollection services, IConfiguration configuration)
    {
        services.ConfigureHttpJsonOptions(options =>
        {
            options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
            options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
        });
        services.AddServiceProblemDetails();
        services.AddExceptionHandler<BillingExceptionHandler>();
        services.AddBillingAuthentication(configuration);
        services.AddServiceOpenApi("Pet Portal billing");
        return services;
    }

    public static WebApplication UseBillingApi(this WebApplication app)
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
                StatusCodes.Status409Conflict)
            .MapInvoiceEndpoints()
            .MapPriceListEndpoints()
            .MapSummaryEndpoints();
        return app;
    }
}
