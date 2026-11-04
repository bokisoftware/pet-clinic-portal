using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using PetPortal.BuildingBlocks.Api.OpenApi;
using PetPortal.BuildingBlocks.Api.Tests.Support;
using PetPortal.BuildingBlocks.Infrastructure.Auth;
namespace PetPortal.BuildingBlocks.Api.Tests.OpenApi;

public sealed class BuildTimeDocumentTests
{
    [Fact]
    public void Placeholders_name_the_connection_string_and_a_secret_long_enough_to_sign_with()
    {
        var settings = BuildTimeDocument.Settings("Things");

        settings.ShouldContainKey("ConnectionStrings:Things");
        settings["ConnectionStrings:Things"].ShouldNotBeNull().ShouldContain("openapi.invalid");
        settings[JwtSigningKey.SecretSetting]!.Length.ShouldBeGreaterThanOrEqualTo(JwtSigningKey.MinimumHmacSha256KeyBytes);
    }

    [Fact]
    public void Outside_document_generation_the_app_keeps_its_settings_and_workers()
    {
        BuildTimeDocument.IsGenerating.ShouldBeFalse();
        var builder = WebApplication.CreateEmptyBuilder(new WebApplicationOptions());
        builder.Services.AddHostedService<IdleWorker>();

        builder.WithPlaceholderSettings("Things").WithoutHostedServicesWhileGenerating();

        builder.Configuration["ConnectionStrings:Things"].ShouldBeNull();
        builder.Services.ShouldContain(descriptor => descriptor.ServiceType == typeof(IHostedService));
    }
}
