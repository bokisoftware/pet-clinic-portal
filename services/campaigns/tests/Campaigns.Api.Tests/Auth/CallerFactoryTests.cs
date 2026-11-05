using System.Security.Claims;
using Campaigns.Api.Auth;
using Campaigns.Application.Access;
using PetPortal.Hosting.AspNetCore.Auth;

namespace Campaigns.Api.Tests.Auth;

public sealed class CallerFactoryTests
{
    private static ClaimsPrincipal Principal(params (string Type, string Value)[] claims) =>
        new(new ClaimsIdentity(claims.Select(claim => new Claim(claim.Type, claim.Value)), "test"));

    [Fact]
    public void Vet_claims_with_a_demo_session_become_a_vet_caller()
    {
        var userId = Guid.NewGuid();
        var clinicId = Guid.NewGuid();

        var caller = Principal(("sub", userId.ToString()), ("role", "vet"), ("clinicId", clinicId.ToString()), ("demo", "session-1")).ToCaller();

        caller.ShouldBe(new Caller(userId, CallerRole.Vet, clinicId, "session-1"));
    }

    [Theory]
    [InlineData("owner", CallerRole.Owner)]
    [InlineData("admin", CallerRole.Admin)]
    [InlineData("service", CallerRole.Service)]
    public void Other_roles_map_without_a_clinic_or_demo(string role, CallerRole expected)
    {
        var caller = Principal(("sub", Guid.NewGuid().ToString()), ("role", role), ("demo", " ")).ToCaller();

        caller.Role.ShouldBe(expected);
        caller.DemoSession.ShouldBeNull();
    }

    [Fact]
    public void Invalid_claims_are_rejected()
    {
        Should.Throw<InvalidCallerException>(() => Principal(("sub", "not-a-guid"), ("role", "vet")).ToCaller());
        Should.Throw<InvalidCallerException>(() => Principal(("sub", Guid.NewGuid().ToString()), ("role", "root")).ToCaller());
        Should.Throw<InvalidCallerException>(() => Principal(("sub", Guid.NewGuid().ToString()), ("role", "vet")).ToCaller());
    }
}
