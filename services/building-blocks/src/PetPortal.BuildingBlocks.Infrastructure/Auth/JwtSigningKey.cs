using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace PetPortal.BuildingBlocks.Infrastructure.Auth;

public static class JwtSigningKey
{
    public const string SecretSetting = "JWT_SECRET";
    public const string SubjectClaim = "sub";
    public const string RoleClaim = "role";
    public const int MinimumHmacSha256KeyBytes = 32;

    public static SymmetricSecurityKey FromSecret(string secret)
    {
        ArgumentException.ThrowIfNullOrEmpty(secret);
        var keyBytes = Encoding.UTF8.GetBytes(secret);
        if (keyBytes.Length < MinimumHmacSha256KeyBytes)
        {
            Array.Resize(ref keyBytes, MinimumHmacSha256KeyBytes);
        }

        return new SymmetricSecurityKey(keyBytes);
    }

    public static TokenValidationParameters ValidationParameters(string secret) => new()
    {
        ValidateIssuer = false,
        ValidateAudience = false,
        ValidateLifetime = true,
        RequireExpirationTime = true,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = FromSecret(secret),
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        ClockSkew = TimeSpan.FromSeconds(30),
        NameClaimType = SubjectClaim,
        RoleClaimType = RoleClaim,
    };
}
