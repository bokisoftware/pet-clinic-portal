using System.Security.Claims;
using Campaigns.Api.Auth;
using Campaigns.Core.Models;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Primitives;

namespace Campaigns.Api.Tests;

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

    [Fact]
    public void Admin_claims_with_a_demo_session_keep_the_clinic()
    {
        var userId = Guid.NewGuid();
        var clinicId = Guid.NewGuid();

        var caller = Principal(("sub", userId.ToString()), ("role", "admin"), ("clinicId", clinicId.ToString()), ("demo", "session-1")).ToCaller();

        caller.ShouldBe(new Caller(userId, CallerRole.Admin, clinicId, "session-1"));
    }

    [Theory]
    [InlineData("owner", CallerRole.Owner)]
    [InlineData("admin", CallerRole.Admin)]
    [InlineData("service", CallerRole.Service)]
    public void Other_roles_map_without_a_clinic_or_demo(string role, CallerRole expected)
    {
        var caller = Principal(("sub", Guid.NewGuid().ToString()), ("role", role)).ToCaller();

        caller.Role.ShouldBe(expected);
        caller.DemoSession.ShouldBeNull();
    }

    [Theory]
    [InlineData("admin", "")]
    [InlineData("admin", " ")]
    [InlineData("vet", "")]
    [InlineData("owner", "")]
    public void An_empty_demo_claim_is_rejected(string role, string demo)
    {
        Should.Throw<InvalidCallerException>(() =>
            Principal(("sub", Guid.NewGuid().ToString()), ("role", role), ("clinicId", Guid.NewGuid().ToString()), ("demo", demo)).ToCaller());
    }

    [Fact]
    public void Invalid_claims_are_rejected()
    {
        Should.Throw<InvalidCallerException>(() => Principal(("sub", "not-a-guid"), ("role", "vet")).ToCaller());
        Should.Throw<InvalidCallerException>(() => Principal(("sub", Guid.NewGuid().ToString()), ("role", "root")).ToCaller());
        Should.Throw<InvalidCallerException>(() => Principal(("sub", Guid.NewGuid().ToString()), ("role", "vet")).ToCaller());
        Should.Throw<InvalidCallerException>(() => Principal(("sub", Guid.NewGuid().ToString()), ("role", "admin"), ("demo", "session-1")).ToCaller());
    }
}
