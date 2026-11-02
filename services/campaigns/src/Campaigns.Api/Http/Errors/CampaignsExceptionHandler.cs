using Campaigns.Api.Application.Access;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Domain;
using Campaigns.Api.Http.Auth;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Campaigns.Api.Http.Errors;

public sealed class CampaignsExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(httpContext);
        var problem = ToProblem(exception);
        if (problem is null)
        {
            return false;
        }

        httpContext.Response.StatusCode = problem.Status ?? StatusCodes.Status500InternalServerError;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = problem,
            Exception = exception,
        });
    }

    public static ProblemDetails? ToProblem(Exception exception) => exception switch
    {
        DomainValidationException validation => new ValidationProblemDetails(
            validation.Errors.ToDictionary(pair => pair.Key, pair => pair.Value))
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "The request is not valid.",
        },
        BadHttpRequestException badRequest => Problem(badRequest.StatusCode, "The request could not be read.", badRequest.Message),
        InvalidCallerException caller => Problem(StatusCodes.Status403Forbidden, "The token does not identify a caller.", caller.Message),
        AccessDeniedException denied => Problem(StatusCodes.Status403Forbidden, "Not allowed.", denied.Message),
        ResourceNotFoundException notFound => Problem(StatusCodes.Status404NotFound, "The resource was not found.", notFound.Message),
        DomainRuleException rule => Problem(StatusCodes.Status409Conflict, "The campaign is not in a state that allows this.", rule.Message),
        DbUpdateConcurrencyException => Problem(StatusCodes.Status409Conflict, "The data changed meanwhile.", "Reload and try again."),
        EmptyAudienceException empty => Problem(StatusCodes.Status422UnprocessableEntity, "The audience is empty.", empty.Message),
        DemoLimitReachedException limit => Problem(StatusCodes.Status429TooManyRequests, "The demo limit is reached.", limit.Message),
        UpstreamUnavailableException upstream => Problem(StatusCodes.Status502BadGateway, "A service this needs is not available.", upstream.Message),
        _ => null,
    };

    private static ProblemDetails Problem(int status, string title, string detail) =>
        new() { Status = status, Title = title, Detail = detail };
}
