using Billing.Api.Application.Access;
using Billing.Api.Domain;
using Billing.Api.Http.Auth;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Billing.Api.Http.Errors;

public sealed class BillingExceptionHandler(IProblemDetailsService problemDetails) : IExceptionHandler
{
    private const string ConcurrentChangeTitle = "The data changed meanwhile.";
    private const string ConcurrentChangeDetail = "Reload and try again.";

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
        ResourceNotFoundException notFound => Problem(StatusCodes.Status404NotFound, "The resource was not found.", notFound.Message),
        DomainRuleException rule => Problem(StatusCodes.Status409Conflict, "The invoice is not in a state that allows this.", rule.Message),
        DbUpdateConcurrencyException => Problem(StatusCodes.Status409Conflict, ConcurrentChangeTitle, ConcurrentChangeDetail),
        DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } } =>
            Problem(StatusCodes.Status409Conflict, ConcurrentChangeTitle, ConcurrentChangeDetail),
        _ => null,
    };

    private static ProblemDetails Problem(int status, string title, string detail) =>
        new() { Status = status, Title = title, Detail = detail };
}
