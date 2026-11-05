using Campaigns.Api.Errors;
using Campaigns.Application.Access;
using Campaigns.Application.Directory;
using Campaigns.Domain;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Hosting.AspNetCore.Problems;

namespace Campaigns.Api.Tests.Errors;

public sealed class ExceptionMappingTests
{
    public static TheoryData<Exception, int> MappedExceptions => new()
    {
        { new DomainValidationException("name", "bad"), StatusCodes.Status400BadRequest },
        { new BadHttpRequestException("bad json"), StatusCodes.Status400BadRequest },
        { new InvalidCallerException("who"), StatusCodes.Status403Forbidden },
        { new AccessDeniedException("no"), StatusCodes.Status403Forbidden },
        { new ResourceNotFoundException("gone"), StatusCodes.Status404NotFound },
        { new DomainRuleException("not now"), StatusCodes.Status409Conflict },
        { new DbUpdateConcurrencyException("raced"), StatusCodes.Status409Conflict },
        { new EmptyAudienceException("nobody"), StatusCodes.Status422UnprocessableEntity },
        { new DemoLimitReachedException("enough"), StatusCodes.Status429TooManyRequests },
        { new UpstreamUnavailableException("down"), StatusCodes.Status502BadGateway },
    };

    [Theory]
    [MemberData(nameof(MappedExceptions))]
    public void Known_exceptions_map_to_problem_details(Exception exception, int status)
    {
        CampaignsExceptionHandler.ToProblem(exception).ShouldNotBeNull().Status.ShouldBe(status);
    }

    [Fact]
    public void Validation_errors_keep_their_fields()
    {
        var problem = CampaignsExceptionHandler.ToProblem(new DomainValidationException("name", "bad"));

        problem.ShouldNotBeNull().Extensions["errors"].ShouldBe(new List<FieldError> { new("name", "bad") });
        problem.Detail.ShouldBe("bad");
    }

    [Fact]
    public void Unknown_exceptions_are_left_to_the_default_handler()
    {
        CampaignsExceptionHandler.ToProblem(new InvalidOperationException()).ShouldBeNull();
    }

    [Fact]
    public void Exceptions_have_the_standard_constructors()
    {
        Exception[] all =
        [
            new AccessDeniedException(), new AccessDeniedException("m", new InvalidOperationException()),
            new ResourceNotFoundException(), new ResourceNotFoundException("m", new InvalidOperationException()),
            new EmptyAudienceException(), new EmptyAudienceException("m", new InvalidOperationException()),
            new DemoLimitReachedException(), new DemoLimitReachedException("m", new InvalidOperationException()),
            new UpstreamUnavailableException(), new UpstreamUnavailableException("m", new InvalidOperationException()),
            new DomainRuleException(), new DomainRuleException("m", new InvalidOperationException()),
            new DomainValidationException(), new DomainValidationException("m", new InvalidOperationException()),
            new InvalidCallerException(), new InvalidCallerException("m", new InvalidOperationException()),
            new PetPortal.Messaging.Abstractions.IntegrationEvents.MalformedEventException(),
        ];

        all.ShouldAllBe(exception => exception.Message.Length > 0);
    }
}
