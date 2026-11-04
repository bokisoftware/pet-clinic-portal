using System.Security.Claims;
using Billing.Api.Auth;
using Billing.Application.Access;
using PetPortal.BuildingBlocks.Api.Auth;

namespace Billing.Api.Tests.Auth;

public sealed class CallerFactoryTests
{
    private static ClaimsPrincipal Principal(params (string Type, string Value)[] claims) =>
        new(new ClaimsIdentity(claims.Select(claim => new Claim(claim.Type, claim.Value)), "test"));

    [Fact]
    public void Vet_claims_become_a_vet_caller()
    {
        var userId = Guid.NewGuid();
        var clinicId = Guid.NewGuid();

        var caller = Principal(("sub", userId.ToString()), ("role", "vet"), ("clinicId", clinicId.ToString())).ToCaller();

        caller.ShouldBe(new Caller(userId, CallerRole.Vet, clinicId));
        caller.SeesEveryClinic.ShouldBeFalse();
    }

    [Theory]
    [InlineData("owner", CallerRole.Owner)]
    [InlineData("admin", CallerRole.Admin)]
    [InlineData("service", CallerRole.Service)]
    public void Other_roles_map_without_a_clinic(string role, CallerRole expected)
    {
        Principal(("sub", Guid.NewGuid().ToString()), ("role", role)).ToCaller().Role.ShouldBe(expected);
    }

    [Fact]
    public void Invalid_claims_are_rejected()
    {
        Should.Throw<InvalidCallerException>(() => Principal(("sub", "not-a-guid"), ("role", "vet")).ToCaller());
        Should.Throw<InvalidCallerException>(() => Principal(("sub", Guid.NewGuid().ToString()), ("role", "root")).ToCaller());
        Should.Throw<InvalidCallerException>(() => Principal(("sub", Guid.NewGuid().ToString()), ("role", "vet")).ToCaller());
    }
}
