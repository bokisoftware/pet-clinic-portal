using Billing.Api.Auth;
using Billing.Api.Errors;
using Billing.Api.OpenApi;
using Billing.Api.Routing;
using PetPortal.Hosting.AspNetCore.Controllers;
using PetPortal.Hosting.AspNetCore.Endpoints;

namespace Billing.Api;

public static class DependencyInjection
{
    public static IServiceCollection AddBillingApi(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddServiceApi<BillingExceptionHandler>(configuration, "Pet Portal billing").AddBillingPolicies();
        services.AddServiceControllers();
        services.AddBillingOpenApi();
        return services;
    }

    public static WebApplication UseBillingApi(this WebApplication app)
    {
        app.UseServiceApi(ApiRoutes.Prefix);
        app.MapControllers();
        return app;
    }
}
