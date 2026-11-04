using System.Diagnostics;
using Campaigns.Application.Campaigns;
using Campaigns.Contracts.Campaigns.Events;
using Campaigns.Infrastructure.Telemetry;
using PetPortal.BuildingBlocks.Infrastructure.Tests.Support;

namespace Campaigns.Infrastructure.Tests.Telemetry;

public sealed class TracePropagationTests : IDisposable
{
    private readonly ActivityRecorder _recorder = new(CampaignsDiagnostics.SourceName);

    public void Dispose() => _recorder.Dispose();

    [Fact]
    public void Outbox_rows_store_the_current_traceparent()
    {
        using var request = CampaignsDiagnostics.ActivitySource.StartActivity("request").ShouldNotBeNull();

        var message = CampaignEventFactory.Sent(new CampaignSentData(Guid.NewGuid(), Guid.NewGuid(), 1), DateTimeOffset.UnixEpoch);

        message.Traceparent.ShouldBe(request.Id);
    }
}
