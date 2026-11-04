using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using PetPortal.BuildingBlocks.Infrastructure.Auth;

namespace Campaigns.Api.IntegrationTests.Support;

public static class TestTokens
{
    public static string Create(Guid userId, string role, Guid? clinicId, string? demo = null, string secret = CampaignsServiceFixture.JwtSecret)
    {
        var claims = new List<Claim> { new("sub", userId.ToString()), new("role", role) };
        if (clinicId is { } clinic)
        {
            claims.Add(new Claim("clinicId", clinic.ToString()));
        }

        if (demo is not null)
        {
            claims.Add(new Claim("demo", demo));
        }

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddMinutes(15),
            SigningCredentials = new SigningCredentials(JwtSigningKey.FromSecret(secret), SecurityAlgorithms.HmacSha256),
        });
    }
}
