using Microsoft.Extensions.Hosting;

namespace PetPortal.Hosting.AspNetCore.Tests.Support;

internal sealed class IdleWorker : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken) => Task.CompletedTask;
}
