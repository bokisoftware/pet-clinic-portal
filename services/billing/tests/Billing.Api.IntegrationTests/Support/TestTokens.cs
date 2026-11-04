using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using PetPortal.BuildingBlocks.Infrastructure.Auth;

namespace Billing.Api.IntegrationTests.Support;

public static class TestTokens
{
    public static string Owner(TestClinic clinic) => Create(clinic.OwnerUserId, "owner", clinic.ClinicId);

    public static string Vet(TestClinic clinic) => Create(clinic.VetUserId, "vet", clinic.ClinicId);

    public static string Admin() => Create(Guid.NewGuid(), "admin", null);

    public static string Create(Guid userId, string role, Guid? clinicId, string secret = BillingServiceFixture.JwtSecret)
    {
        var claims = new List<Claim> { new("sub", userId.ToString()), new("role", role) };
        if (clinicId is { } clinic)
        {
            claims.Add(new Claim("clinicId", clinic.ToString()));
        }

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddMinutes(15),
            SigningCredentials = new SigningCredentials(JwtSigningKey.FromSecret(secret), SecurityAlgorithms.HmacSha256),
        });
    }
}
