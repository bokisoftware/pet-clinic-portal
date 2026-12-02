using System.Diagnostics;
using Campaigns.Core.Dtos;
using Campaigns.Core.Services;
using PetPortal.Messaging.Kafka.Tests.Support;

namespace Campaigns.Infrastructure.Tests;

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
