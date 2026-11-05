using Billing.Api.Errors;
using Billing.Application.Access;
using Billing.Domain;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Hosting.AspNetCore.Problems;

namespace Billing.Api.Tests.Errors;

public sealed class ExceptionMappingTests
{
    public static TheoryData<Exception, int> MappedExceptions => new()
    {
        { new DomainValidationException("code", "bad"), StatusCodes.Status400BadRequest },
        { new ResourceNotFoundException("gone"), StatusCodes.Status404NotFound },
        { new DomainRuleException("not now"), StatusCodes.Status409Conflict },
        { new DbUpdateConcurrencyException("raced"), StatusCodes.Status409Conflict },
        { new InvalidCallerException("who"), StatusCodes.Status403Forbidden },
        { new BadHttpRequestException("bad json"), StatusCodes.Status400BadRequest },
        { new DbUpdateException("raced", new PostgresException("duplicate", "ERROR", "ERROR", PostgresErrorCodes.UniqueViolation)), StatusCodes.Status409Conflict },
    };

    [Theory]
    [MemberData(nameof(MappedExceptions))]
    public void Known_exceptions_map_to_problem_details(Exception exception, int status)
    {
        BillingExceptionHandler.ToProblem(exception)!.Status.ShouldBe(status);
    }

    [Fact]
    public void Validation_errors_keep_their_fields()
    {
        var problem = BillingExceptionHandler.ToProblem(new DomainValidationException("code", "bad"));

        problem.ShouldNotBeNull().Extensions["errors"].ShouldBe(new List<FieldError> { new("code", "bad") });
        problem.Detail.ShouldBe("bad");
    }

    [Fact]
    public void Unknown_exceptions_are_left_to_the_default_handler()
    {
        BillingExceptionHandler.ToProblem(new InvalidOperationException()).ShouldBeNull();
        BillingExceptionHandler.ToProblem(new DbUpdateException("other", new InvalidOperationException())).ShouldBeNull();
    }
}
