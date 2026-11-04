using Microsoft.AspNetCore.Authentication.JwtBearer;
using PetPortal.BuildingBlocks.Infrastructure.Auth;

namespace Campaigns.Api.Auth;

public static class CampaignsAuthentication
{
    public const string JwtSecretKey = JwtSigningKey.SecretSetting;

    public static IServiceCollection AddCampaignsAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        var secret = configuration[JwtSecretKey];
        if (string.IsNullOrEmpty(secret))
        {
            throw new InvalidOperationException($"Set {JwtSecretKey} to the secret the api signs its tokens with.");
        }

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = JwtSigningKey.ValidationParameters(secret);
            });
        services.AddAuthorizationBuilder().AddCampaignsPolicies();
        return services;
    }
}
