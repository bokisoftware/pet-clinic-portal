using System.Security.Claims;
using Campaigns.Infrastructure.Auth;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using PetPortal.BuildingBlocks.Infrastructure.Auth;

namespace Campaigns.Infrastructure.Directory;

public sealed class ServiceTokens(string secret, TimeProvider timeProvider)
{
    public const string Subject = "00000000-0000-4000-8000-00000000a003";
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);
    public static readonly TimeSpan RenewBefore = TimeSpan.FromMinutes(1);

    private readonly Lock _gate = new();
    private string? _token;
    private DateTimeOffset _expiresAt;

    public string Current()
    {
        var now = timeProvider.GetUtcNow();
        lock (_gate)
        {
            if (_token is null || _expiresAt - now < RenewBefore)
            {
                _expiresAt = now + Lifetime;
                _token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
                {
                    Subject = new ClaimsIdentity([new Claim(CampaignsClaims.Subject, Subject), new Claim(CampaignsClaims.Role, CampaignsRoles.Service)]),
                    IssuedAt = now.UtcDateTime,
                    NotBefore = now.UtcDateTime,
                    Expires = _expiresAt.UtcDateTime,
                    SigningCredentials = new SigningCredentials(JwtSigningKey.FromSecret(secret), SecurityAlgorithms.HmacSha256),
                });
            }

            return _token;
        }
    }
}
