using System.Net.Mime;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.OpenApi;
using PetPortal.Hosting.AspNetCore.Json;
using PetPortal.Hosting.AspNetCore.OpenApi;
using PetPortal.Hosting.AspNetCore.Problems;

namespace PetPortal.Hosting.AspNetCore.Controllers;

public static class ServiceControllers
{
    public const string InvalidRequest = "The request is not valid.";

    public static IServiceCollection AddServiceControllers(this IServiceCollection services)
    {
        services
            .AddControllers(options => options.ModelValidatorProviders.Clear())
            .AddJsonOptions(options => ServiceJson.Apply(options.JsonSerializerOptions))
            .ConfigureApiBehaviorOptions(options => options.InvalidModelStateResponseFactory = context => InvalidRequestResult(context.ModelState));
        return services.Configure<OpenApiOptions>(
            ServiceOpenApi.DocumentName,
            options => options.AddOperationTransformer<JsonRequestBodyTransformer>());
    }

    public static ObjectResult InvalidRequestResult(ModelStateDictionary modelState)
    {
        ArgumentNullException.ThrowIfNull(modelState);
        var message = modelState.Values
            .SelectMany(entry => entry.Errors)
            .Select(error => error.ErrorMessage)
            .FirstOrDefault(text => !string.IsNullOrWhiteSpace(text));
        var problem = Problem.Of(StatusCodes.Status400BadRequest, message ?? InvalidRequest);
        ProblemShape.Apply(problem, StatusCodes.Status400BadRequest);
        return new ObjectResult(problem)
        {
            StatusCode = StatusCodes.Status400BadRequest,
            ContentTypes = { MediaTypeNames.Application.ProblemJson },
        };
    }
}
