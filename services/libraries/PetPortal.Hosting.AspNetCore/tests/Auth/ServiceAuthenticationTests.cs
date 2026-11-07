using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Hosting.Auth;

namespace PetPortal.Hosting.AspNetCore.Tests.Auth;

public sealed class ServiceAuthenticationTests
{
    [Fact]
    public void Without_the_signing_secret_the_service_refuses_to_start()
    {
        var configuration = new ConfigurationBuilder().Build();

        Should.Throw<InvalidOperationException>(() => new ServiceCollection().AddServiceAuthentication(configuration))
            .Message.ShouldContain(JwtSigningKey.SecretSetting);
    }

    [Fact]
    public void Bearer_tokens_keep_their_claim_names_and_are_checked_against_the_secret()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { [JwtSigningKey.SecretSetting] = new string('s', 48) })
            .Build();
        var services = new ServiceCollection();

        services.AddServiceAuthentication(configuration).AddPolicy("any", policy => policy.RequireAuthenticatedUser());

        using var provider = services.BuildServiceProvider();
        provider.GetRequiredService<IOptions<AuthenticationOptions>>().Value.DefaultScheme.ShouldBe(JwtBearerDefaults.AuthenticationScheme);
        var bearer = provider.GetRequiredService<IOptionsMonitor<JwtBearerOptions>>().Get(JwtBearerDefaults.AuthenticationScheme);
        bearer.MapInboundClaims.ShouldBeFalse();
        bearer.TokenValidationParameters.IssuerSigningKey.ShouldNotBeNull();
    }
}
