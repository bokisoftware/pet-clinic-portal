using System.Diagnostics;
using System.Text;
using Confluent.Kafka;
using Npgsql;
using PetPortal.BuildingBlocks.Application.Outbox;
using PetPortal.BuildingBlocks.Infrastructure.Messaging;
using PetPortal.BuildingBlocks.Infrastructure.Persistence;
using PetPortal.BuildingBlocks.Infrastructure.Telemetry;
using PetPortal.BuildingBlocks.Infrastructure.Tests.Support;

namespace PetPortal.BuildingBlocks.Infrastructure.Tests.Telemetry;

public sealed class KafkaTraceContextTests : IDisposable
{
    private const string IncomingTraceparent = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";

    private readonly ActivityRecorder _recorder = new(TestDiagnostics.Instance.SourceName);

    public void Dispose() => _recorder.Dispose();

    [Fact]
    public void Consumer_activity_is_a_child_of_the_kafka_traceparent_header()
    {
        var headers = new Headers { { KafkaTraceContext.HeaderName, Encoding.UTF8.GetBytes(IncomingTraceparent) } };

        using (var activity = KafkaTraceContext.StartConsume(TestDiagnostics.Instance.ActivitySource, "petportal.appointments", 2, 41, headers).ShouldNotBeNull())
        {
            activity.Kind.ShouldBe(ActivityKind.Consumer);
            activity.ParentId.ShouldBe(IncomingTraceparent);
            activity.TraceId.ToHexString().ShouldBe("4bf92f3577b34da6a3ce929d0e0e4736");
            activity.GetTagItem("messaging.destination.name").ShouldBe("petportal.appointments");
            activity.GetTagItem("messaging.kafka.offset").ShouldBe(41L);
        }

        _recorder.Stopped.ShouldContain(stopped => stopped.DisplayName == $"{"petportal.appointments"} process");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("not-a-traceparent")]
    public void Consumer_activity_without_a_valid_header_starts_a_new_trace(string? traceparent)
    {
        var headers = new Headers();
        if (traceparent is not null)
        {
            headers.Add(KafkaTraceContext.HeaderName, Encoding.UTF8.GetBytes(traceparent));
        }

        using var activity = KafkaTraceContext.StartConsume(TestDiagnostics.Instance.ActivitySource, "petportal.records", 0, 1, headers).ShouldNotBeNull();

        activity.ParentId.ShouldBeNull();
        KafkaTraceContext.ReadTraceparent(null).ShouldBeNull();
    }

    [Fact]
    public void Publish_activity_continues_the_stored_trace_and_its_id_becomes_the_kafka_header()
    {
        var message = new OutboxMessage(Guid.NewGuid(), "petportal.test", "key", "petportal.test.happened.v1", "{}", DateTimeOffset.UnixEpoch, IncomingTraceparent);

        using var activity = KafkaTraceContext.StartPublish(TestDiagnostics.Instance.ActivitySource, message.Topic, message.MessageKey, message.Id, message.Traceparent).ShouldNotBeNull();
        var kafkaMessage = KafkaOutboxPublisher.ToKafkaMessage(message, activity.Id);

        activity.Kind.ShouldBe(ActivityKind.Producer);
        activity.ParentId.ShouldBe(IncomingTraceparent);
        var header = KafkaTraceContext.ReadTraceparent(kafkaMessage.Headers).ShouldNotBeNull();
        header.ShouldBe(activity.Id);
        ActivityContext.Parse(header, null).TraceId.ToHexString().ShouldBe("4bf92f3577b34da6a3ce929d0e0e4736");
        kafkaMessage.Key.ShouldBe("key");
    }

    [Fact]
    public void Kafka_message_has_no_traceparent_header_without_a_trace()
    {
        var message = new OutboxMessage(Guid.NewGuid(), "petportal.test", "key", "petportal.test.happened.v1", "{}", DateTimeOffset.UnixEpoch);

        var kafkaMessage = KafkaOutboxPublisher.ToKafkaMessage(message, null);

        kafkaMessage.Headers.Select(header => header.Key).ShouldBe(["content-type"]);
    }

    [Fact]
    public void Database_commands_are_traced_only_inside_an_activity()
    {
        using var command = new NpgsqlCommand("SELECT 1");
        Activity.Current = null;
        PostgresDatabase.IsTracedCommand(command).ShouldBeFalse();

        using var activity = TestDiagnostics.Instance.ActivitySource.StartActivity("work");
        PostgresDatabase.IsTracedCommand(command).ShouldBeTrue();
    }

}
