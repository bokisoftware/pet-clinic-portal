using Billing.Api.Auth;
using Billing.Api.Endpoints;
using Billing.Api.Errors;
using PetPortal.Hosting.AspNetCore.Endpoints;

namespace Billing.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddBillingApi(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddServiceApi<BillingExceptionHandler>(configuration, "Pet Portal billing").AddBillingPolicies();
        return services;
    }

    public static WebApplication UseBillingApi(this WebApplication app)
    {
        app.MapServiceApi(
                ApiRoutes.Prefix,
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
