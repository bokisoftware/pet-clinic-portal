using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.IdentityModel.JsonWebTokens;
using PetPortal.BuildingBlocks.Infrastructure.Auth;

namespace PetPortal.BuildingBlocks.Infrastructure.Tests.Auth;

public sealed class JwtSigningKeyTests
{
    private static string NodeStyleToken(string secret, object payload)
    {
        static string Base64Url(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

        var header = Base64Url(JsonSerializer.SerializeToUtf8Bytes(new { alg = "HS256", typ = "JWT" }));
        var body = Base64Url(JsonSerializer.SerializeToUtf8Bytes(payload));
        var signature = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.ASCII.GetBytes($"{header}.{body}"));
        return $"{header}.{body}.{Base64Url(signature)}";
    }

    private static object Payload(long expiresInSeconds = 600) => new
    {
        sub = Guid.NewGuid(),
        role = "vet",
        clinicId = Guid.NewGuid(),
        iat = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
        exp = DateTimeOffset.UtcNow.ToUnixTimeSeconds() + expiresInSeconds,
    };

    [Theory]
    [InlineData("sixteen-chars-ok")]
    [InlineData("test-secret-test-secret-test-secret")]
    public async Task Tokens_signed_like_the_node_api_validate_even_with_short_secrets(string secret)
    {
        var result = await new JsonWebTokenHandler().ValidateTokenAsync(
            NodeStyleToken(secret, Payload()),
            JwtSigningKey.ValidationParameters(secret));

        result.IsValid.ShouldBeTrue(result.Exception?.Message);
        result.ClaimsIdentity.FindFirst(JwtSigningKey.RoleClaim)!.Value.ShouldBe("vet");
    }

    [Fact]
    public async Task Tokens_signed_with_another_secret_are_rejected()
    {
        var result = await new JsonWebTokenHandler().ValidateTokenAsync(
            NodeStyleToken("another-secret-value", Payload()),
            JwtSigningKey.ValidationParameters("sixteen-chars-ok"));

        result.IsValid.ShouldBeFalse();
    }

    [Fact]
    public async Task Expired_tokens_are_rejected_after_the_clock_skew()
    {
        var withinSkew = await new JsonWebTokenHandler().ValidateTokenAsync(
            NodeStyleToken("sixteen-chars-ok", Payload(-10)),
            JwtSigningKey.ValidationParameters("sixteen-chars-ok"));
        var beyondSkew = await new JsonWebTokenHandler().ValidateTokenAsync(
            NodeStyleToken("sixteen-chars-ok", Payload(-120)),
            JwtSigningKey.ValidationParameters("sixteen-chars-ok"));

        withinSkew.IsValid.ShouldBeTrue();
        beyondSkew.IsValid.ShouldBeFalse();
    }

    [Fact]
    public void Short_secrets_are_zero_padded_to_the_hmac_minimum()
    {
        JwtSigningKey.FromSecret("short").Key.Length.ShouldBe(JwtSigningKey.MinimumHmacSha256KeyBytes);
        JwtSigningKey.FromSecret(new string('k', 40)).Key.Length.ShouldBe(40);
    }
}
