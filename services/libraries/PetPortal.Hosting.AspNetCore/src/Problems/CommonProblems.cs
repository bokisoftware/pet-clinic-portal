using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using PetPortal.Hosting.AspNetCore.Auth;

namespace PetPortal.Hosting.AspNetCore.Problems;

public static class CommonProblems
{
    public const string ConcurrentChange = "The data changed meanwhile. Reload and try again.";

    public static ProblemDetails? For(Exception exception) => exception switch
    {
        BadHttpRequestException badRequest => Problem.Of(badRequest.StatusCode, badRequest.Message),
        InvalidCallerException caller => Problem.Of(StatusCodes.Status403Forbidden, caller.Message),
        DbUpdateConcurrencyException => Problem.Of(StatusCodes.Status409Conflict, ConcurrentChange),
        DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } } =>
            Problem.Of(StatusCodes.Status409Conflict, ConcurrentChange),
        _ => null,
    };
}
