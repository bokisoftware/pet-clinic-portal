using Microsoft.Extensions.Hosting;
namespace PetPortal.BuildingBlocks.Api.Tests.Support;

internal sealed class IdleWorker : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken) => Task.CompletedTask;
}
