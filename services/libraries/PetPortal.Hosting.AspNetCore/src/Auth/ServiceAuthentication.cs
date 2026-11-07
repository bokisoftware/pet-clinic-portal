using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using PetPortal.Hosting.Auth;

namespace PetPortal.Hosting.AspNetCore.Auth;

public static class ServiceAuthentication
{
    public static AuthorizationBuilder AddServiceAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        var secret = configuration[JwtSigningKey.SecretSetting];
        if (string.IsNullOrEmpty(secret))
        {
            throw new InvalidOperationException($"Set {JwtSigningKey.SecretSetting} to the secret the api signs its tokens with.");
        }

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = JwtSigningKey.ValidationParameters(secret);
            });
        return services.AddAuthorizationBuilder();
    }
}
