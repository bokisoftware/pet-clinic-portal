using Microsoft.AspNetCore.Mvc;
using PetPortal.Hosting.AspNetCore.Problems;
using PetPortal.Primitives;

namespace Billing.Api;

public sealed class BillingExceptionHandler(IProblemDetailsService problemDetails) : ProblemExceptionHandler(problemDetails)
{
    public static ProblemDetails? ToProblem(Exception exception) => exception switch
    {
        DomainValidationException validation => Problem.Invalid(validation.Errors),
        ResourceNotFoundException notFound => Problem.Of(StatusCodes.Status404NotFound, notFound.Message),
        DomainRuleException rule => Problem.Of(StatusCodes.Status409Conflict, rule.Message),
        _ => CommonProblems.For(exception),
    };

    protected override ProblemDetails? Map(Exception exception) => ToProblem(exception);
}
