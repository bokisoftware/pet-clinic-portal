using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Hosting.AspNetCore.Json;
using PetPortal.Hosting.AspNetCore.OpenApi;
using PetPortal.Hosting.AspNetCore.Problems;
using PetPortal.Hosting.AspNetCore.Telemetry;

namespace PetPortal.Hosting.AspNetCore.Endpoints;

public static class ServiceApi
{
    public static AuthorizationBuilder AddServiceApi<TExceptionHandler>(
        this IServiceCollection services,
        IConfiguration configuration,
        string title)
        where TExceptionHandler : class, IExceptionHandler
    {
        services.AddServiceJson();
        services.AddServiceProblemDetails();
        services.AddExceptionHandler<TExceptionHandler>();
        services.AddServiceOpenApi(title);
        return services.AddServiceAuthentication(configuration);
    }

    public static WebApplication UseServiceApi(this WebApplication app, string prefix)
    {
        ArgumentNullException.ThrowIfNull(app);
        app.UseRequestLog();
        app.UseExceptionHandler();
        app.UseStatusCodePages();
        app.UseAuthentication();
        app.UseAuthorization();

        app.MapOpenApi(prefix + "/openapi.json").AllowAnonymous();
        app.MapHealthEndpoints(prefix);
        return app;
    }

    public static RouteGroupBuilder MapServiceApi(this WebApplication app, string prefix, params int[] problemStatuses) =>
        app.UseServiceApi(prefix).MapGroup(prefix).ProducesProblems(problemStatuses);
}
