using System.Diagnostics;
using System.Text;
using Campaigns.Api.Application.Events;
using Campaigns.Api.Application.Outbox;
using Campaigns.Api.Infrastructure.Kafka;
using Campaigns.Api.Infrastructure.Persistence;
using Campaigns.Api.Infrastructure.Telemetry;
using Confluent.Kafka;
using Npgsql;

namespace Campaigns.UnitTests.Telemetry;

public sealed class TracePropagationTests : IDisposable
{
    private const string IncomingTraceparent = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";

    private readonly ActivityRecorder _recorder = new();

    public void Dispose() => _recorder.Dispose();

    [Fact]
    public void Consumer_activity_is_a_child_of_the_kafka_traceparent_header()
    {
        var headers = new Headers { { KafkaTraceContext.HeaderName, Encoding.UTF8.GetBytes(IncomingTraceparent) } };

        using (var activity = KafkaTraceContext.StartConsume(EventTopics.Notifications, 2, 41, headers).ShouldNotBeNull())
        {
            activity.Kind.ShouldBe(ActivityKind.Consumer);
            activity.ParentId.ShouldBe(IncomingTraceparent);
            activity.GetTagItem("messaging.kafka.offset").ShouldBe(41L);
        }

        _recorder.Stopped.ShouldContain(stopped => stopped.DisplayName == $"{EventTopics.Notifications} process");
        KafkaTraceContext.ReadTraceparent(null).ShouldBeNull();
    }

    [Fact]
    public void Outbox_rows_store_the_current_traceparent()
    {
        using var request = CampaignsTelemetry.ActivitySource.StartActivity("request").ShouldNotBeNull();

        var message = CampaignEvents.Sent(new CampaignSentData(Guid.NewGuid(), Guid.NewGuid(), 1), DateTimeOffset.UnixEpoch);

        message.Traceparent.ShouldBe(request.Id);
    }

    [Fact]
    public void Publish_activity_continues_the_stored_trace_and_its_id_becomes_the_kafka_header()
    {
        var message = new OutboxMessage(Guid.NewGuid(), EventTopics.Campaigns, "key", EventTypes.CampaignSent, "{}", DateTimeOffset.UnixEpoch, IncomingTraceparent);

        using var activity = KafkaTraceContext.StartPublish(message.Topic, message.MessageKey, message.Id, message.Traceparent).ShouldNotBeNull();
        var kafkaMessage = KafkaOutboxPublisher.ToKafkaMessage(message, activity.Id);

        activity.ParentId.ShouldBe(IncomingTraceparent);
        KafkaTraceContext.ReadTraceparent(kafkaMessage.Headers).ShouldBe(activity.Id);
        KafkaOutboxPublisher.ToKafkaMessage(message, null).Headers.Count.ShouldBe(1);
    }

    [Fact]
    public void Database_commands_are_traced_only_inside_an_operation()
    {
        Activity.Current = null;
        using var command = new NpgsqlCommand("select 1");

        CampaignsDatabase.IsTracedCommand(command).ShouldBeFalse();
        using var operation = CampaignsTelemetry.ActivitySource.StartActivity("operation");
        CampaignsDatabase.IsTracedCommand(command).ShouldBe(operation is not null);
    }
}
