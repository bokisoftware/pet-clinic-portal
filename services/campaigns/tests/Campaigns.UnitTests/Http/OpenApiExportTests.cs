using Campaigns.Api.Http.OpenApi;
using Campaigns.Api.Infrastructure.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Campaigns.UnitTests.Http;

public sealed class OpenApiExportTests
{
    [Fact]
    public void Reads_the_target_and_hides_the_flag_from_the_host()
    {
        string[] args = ["--urls", "http://+:8080", "--openapi", "/out/openapi.json"];

        OpenApiExport.IsRequested(args).ShouldBeTrue();
        OpenApiExport.TargetFor(args).ShouldBe("/out/openapi.json");
        OpenApiExport.HostArguments(args).ShouldBe(["--urls", "http://+:8080"]);
        OpenApiExport.TargetFor(["--openapi"]).ShouldBe("openapi.json");
        OpenApiExport.HostArguments(["--openapi"]).ShouldBeEmpty();
        OpenApiExport.IsRequested(["--health"]).ShouldBeFalse();
        OpenApiExport.HostArguments(["--health"]).ShouldBe(["--health"]);
    }

    [Fact]
    public void Drops_the_servers_and_indents_like_the_checked_in_document()
    {
        var json = OpenApiExport.Normalize("""{"openapi":"3.1.1","servers":[{"url":"http://localhost/"}],"info":{"title":"A & B"}}""");

        json.ShouldBe("{\n    \"openapi\": \"3.1.1\",\n    \"info\": {\n        \"title\": \"A & B\"\n    }\n}\n");
    }

    [Fact]
    public async Task Replaces_the_server_and_removes_only_the_service_workers()
    {
        var services = new ServiceCollection();
        services.AddSingleton<IHostedService, ForeignWorker>();
        services.AddSingleton<IHostedService, DatabaseMigrator>();
        services.AddSingleton<IServer, ForeignServer>();

        services.WithoutServerAndWorkers();

        services.Where(descriptor => descriptor.ServiceType == typeof(IHostedService))
            .Select(descriptor => descriptor.ImplementationType).ShouldBe([typeof(ForeignWorker)]);
        using var provider = services.BuildServiceProvider();
        var server = provider.GetRequiredService<IServer>();
        server.ShouldNotBeOfType<ForeignServer>();
        server.Features.ShouldNotBeNull();
        await server.StopAsync(CancellationToken.None);
    }

    private sealed class ForeignWorker : IHostedService
    {
        public Task StartAsync(CancellationToken cancellationToken) => Task.CompletedTask;

        public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }

    private sealed class ForeignServer : IServer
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
