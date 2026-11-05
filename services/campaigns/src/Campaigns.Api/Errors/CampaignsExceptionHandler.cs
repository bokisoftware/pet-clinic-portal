using Campaigns.Application.Access;
using Campaigns.Application.Directory;
using Campaigns.Domain;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Hosting.AspNetCore.Problems;

namespace Campaigns.Api.Errors;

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
        DomainValidationException validation => Problem.Invalid(validation.Errors),
        BadHttpRequestException badRequest => Problem.Of(badRequest.StatusCode, badRequest.Message),
        InvalidCallerException caller => Problem.Of(StatusCodes.Status403Forbidden, caller.Message),
        AccessDeniedException denied => Problem.Of(StatusCodes.Status403Forbidden, denied.Message),
        ResourceNotFoundException notFound => Problem.Of(StatusCodes.Status404NotFound, notFound.Message),
        DomainRuleException rule => Problem.Of(StatusCodes.Status409Conflict, rule.Message),
        DbUpdateConcurrencyException => Problem.Of(StatusCodes.Status409Conflict, "The data changed meanwhile. Reload and try again."),
        EmptyAudienceException empty => Problem.Of(StatusCodes.Status422UnprocessableEntity, empty.Message),
        DemoLimitReachedException limit => Problem.Of(StatusCodes.Status429TooManyRequests, limit.Message),
        UpstreamUnavailableException upstream => Problem.Of(StatusCodes.Status502BadGateway, upstream.Message),
        _ => null,
    };
}
