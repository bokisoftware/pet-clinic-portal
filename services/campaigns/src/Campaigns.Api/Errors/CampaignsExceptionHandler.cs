using Campaigns.Application.Access;
using Campaigns.Application.Directory;
using Campaigns.Domain;
using Microsoft.AspNetCore.Mvc;
using PetPortal.Hosting.AspNetCore.Problems;

namespace Campaigns.Api.Errors;

public sealed class CampaignsExceptionHandler(IProblemDetailsService problemDetails) : ProblemExceptionHandler(problemDetails)
{
    public static ProblemDetails? ToProblem(Exception exception) => exception switch
    {
        DomainValidationException validation => Problem.Invalid(validation.Errors),
        AccessDeniedException denied => Problem.Of(StatusCodes.Status403Forbidden, denied.Message),
        ResourceNotFoundException notFound => Problem.Of(StatusCodes.Status404NotFound, notFound.Message),
        DomainRuleException rule => Problem.Of(StatusCodes.Status409Conflict, rule.Message),
        EmptyAudienceException empty => Problem.Of(StatusCodes.Status422UnprocessableEntity, empty.Message),
        DemoLimitReachedException limit => Problem.Of(StatusCodes.Status429TooManyRequests, limit.Message),
        UpstreamUnavailableException upstream => Problem.Of(StatusCodes.Status502BadGateway, upstream.Message),
        _ => CommonProblems.For(exception),
    };

    protected override ProblemDetails? Map(Exception exception) => ToProblem(exception);
}
