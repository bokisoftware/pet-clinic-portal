using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Hosting.AspNetCore.Problems;

namespace PetPortal.Hosting.AspNetCore.Tests.Problems;

public sealed class CommonProblemsTests
{
    public static TheoryData<Exception, int> MappedExceptions => new()
    {
        { new BadHttpRequestException("bad json"), StatusCodes.Status400BadRequest },
        { new InvalidCallerException("who"), StatusCodes.Status403Forbidden },
        { new DbUpdateConcurrencyException("raced"), StatusCodes.Status409Conflict },
        { new DbUpdateException("raced", new PostgresException("duplicate", "ERROR", "ERROR", PostgresErrorCodes.UniqueViolation)), StatusCodes.Status409Conflict },
    };

    [Theory]
    [MemberData(nameof(MappedExceptions))]
    public void Exceptions_every_service_raises_map_to_one_status(Exception exception, int status)
    {
        CommonProblems.For(exception)!.Status.ShouldBe(status);
    }

    [Fact]
    public void A_concurrent_change_asks_the_user_to_reload()
    {
        CommonProblems.For(new DbUpdateConcurrencyException("raced"))!.Detail.ShouldBe(CommonProblems.ConcurrentChange);
    }

    [Fact]
    public void Other_exceptions_are_left_to_the_service()
    {
        CommonProblems.For(new InvalidOperationException()).ShouldBeNull();
        CommonProblems.For(new DbUpdateException("other", new InvalidOperationException())).ShouldBeNull();
    }
}
