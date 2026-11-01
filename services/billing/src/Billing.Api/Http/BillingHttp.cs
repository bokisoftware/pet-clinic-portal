using System.Text.Json;
using System.Text.Json.Serialization;
using Billing.Api.Http.Auth;
using Billing.Api.Http.Endpoints;
using Billing.Api.Http.Errors;
using Billing.Api.Http.OpenApi;

namespace Billing.Api.Http;

public static class BillingHttp
{
    public const string ApiPrefix = "/api/billing";

    public static IServiceCollection AddBillingHttp(this IServiceCollection services, IConfiguration configuration)
    {
        services.ConfigureHttpJsonOptions(options =>
        {
            options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
            options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
        });
        services.AddProblemDetails();
        services.AddExceptionHandler<BillingExceptionHandler>();
        services.AddBillingAuthentication(configuration);
        services.AddOpenApi(options => options.AddDocumentTransformer<BearerSecurityTransformer>());
        return services;
    }

    public static WebApplication UseBillingHttp(this WebApplication app)
    {
        ArgumentNullException.ThrowIfNull(app);
        app.UseExceptionHandler();
        app.UseStatusCodePages();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapOpenApi(ApiPrefix + "/openapi.json").AllowAnonymous();
        app.MapHealthEndpoints(ApiPrefix);
        app.MapGroup(ApiPrefix)
            .MapInvoiceEndpoints()
            .MapPriceListEndpoints()
            .MapSummaryEndpoints();
        return app;
    }
}
