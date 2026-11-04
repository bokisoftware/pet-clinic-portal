using System.Globalization;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.OpenApi;

namespace Campaigns.Api.Http.OpenApi;

public static class OpenApiExport
{
    public const string Flag = "--openapi";
    private const string DocumentName = "v1";

    private static readonly JsonSerializerOptions Indented = new()
    {
        WriteIndented = true,
        IndentSize = 4,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    public static bool IsRequested(string[] args) => args.Contains(Flag, StringComparer.Ordinal);

    public static string TargetFor(string[] args)
    {
        var index = Array.IndexOf(args, Flag);
        return index >= 0 && index + 1 < args.Length ? args[index + 1] : "openapi.json";
    }

    public static string[] HostArguments(string[] args)
    {
        var index = Array.IndexOf(args, Flag);
        if (index < 0)
        {
            return args;
        }

        var count = index + 1 < args.Length ? 2 : 1;
        return [.. args.Take(index), .. args.Skip(index + count)];
    }

    public static IServiceCollection WithoutServerAndWorkers(this IServiceCollection services)
    {
        var assembly = typeof(OpenApiExport).Assembly;
        var workers = services
            .Where(descriptor => descriptor.ServiceType == typeof(IHostedService) && descriptor.ImplementationType?.Assembly == assembly)
            .ToList();
        foreach (var worker in workers)
        {
            services.Remove(worker);
        }

        services.Replace(ServiceDescriptor.Singleton<IServer, NoListeningServer>());
        return services;
    }

    public static async Task<int> RunAsync(WebApplication app, string target, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(app);
        await app.StartAsync(cancellationToken);
        try
        {
            await File.WriteAllTextAsync(target, await RenderAsync(app.Services, cancellationToken), cancellationToken);
        }
        finally
        {
            await app.StopAsync(cancellationToken);
        }

        return 0;
    }

    public static async Task<string> RenderAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var provider = services.GetRequiredKeyedService<IOpenApiDocumentProvider>(DocumentName);
        var document = await provider.GetOpenApiDocumentAsync(cancellationToken);
        using var text = new StringWriter(CultureInfo.InvariantCulture);
        document.SerializeAsV31(new OpenApiJsonWriter(text));
        return Normalize(text.ToString());
    }

    public static string Normalize(string json)
    {
        var document = JsonNode.Parse(json)!.AsObject();
        document.Remove("servers");
        return document.ToJsonString(Indented) + "\n";
    }

    private sealed class NoListeningServer : IServer
    {
        public IFeatureCollection Features { get; } = new FeatureCollection();

        public Task StartAsync<TContext>(IHttpApplication<TContext> application, CancellationToken cancellationToken)
            where TContext : notnull => Task.CompletedTask;

        public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

        public void Dispose()
        {
        }
    }
}
