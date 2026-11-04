using System.Reflection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using PetPortal.BuildingBlocks.Infrastructure.Auth;

namespace PetPortal.BuildingBlocks.Api.OpenApi;

public static class BuildTimeDocument
{
    public static bool IsGenerating => Assembly.GetEntryAssembly()?.GetName().Name == "GetDocument.Insider";

    public static IReadOnlyDictionary<string, string?> Settings(string connectionStringName) => new Dictionary<string, string?>
    {
        [$"ConnectionStrings:{connectionStringName}"] = "Host=openapi.invalid;Database=openapi",
        [JwtSigningKey.SecretSetting] = "openapi-build-time-placeholder-not-a-signing-secret",
    };

    public static WebApplicationBuilder WithPlaceholderSettings(this WebApplicationBuilder builder, string connectionStringName)
    {
        ArgumentNullException.ThrowIfNull(builder);
        if (IsGenerating)
        {
            builder.Configuration.AddInMemoryCollection(Settings(connectionStringName));
        }

        return builder;
    }

    public static WebApplicationBuilder WithoutHostedServicesWhileGenerating(this WebApplicationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        if (IsGenerating)
        {
            builder.Services.RemoveAll<IHostedService>();
        }

        return builder;
    }
}
