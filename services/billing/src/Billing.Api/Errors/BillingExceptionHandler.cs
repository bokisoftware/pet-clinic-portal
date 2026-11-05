using Billing.Application.Access;
using Billing.Domain;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Hosting.AspNetCore.Problems;

namespace Billing.Api.Errors;

public sealed class BillingExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    private const string ConcurrentChange = "The data changed meanwhile. Reload and try again.";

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
        ResourceNotFoundException notFound => Problem.Of(StatusCodes.Status404NotFound, notFound.Message),
        DomainRuleException rule => Problem.Of(StatusCodes.Status409Conflict, rule.Message),
        DbUpdateConcurrencyException => Problem.Of(StatusCodes.Status409Conflict, ConcurrentChange),
        DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } } =>
            Problem.Of(StatusCodes.Status409Conflict, ConcurrentChange),
        _ => null,
    };
}
