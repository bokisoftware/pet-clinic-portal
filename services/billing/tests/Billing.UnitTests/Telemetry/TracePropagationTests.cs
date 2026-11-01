using System.Diagnostics;
using System.Text;
using Billing.Api.Application.Events;
using Billing.Api.Application.Outbox;
using Billing.Api.Infrastructure.Kafka;
using Billing.Api.Infrastructure.Persistence;
using Billing.Api.Infrastructure.Telemetry;
using Billing.UnitTests.Support;
using Confluent.Kafka;
using Npgsql;

namespace Billing.UnitTests.Telemetry;

public sealed class TracePropagationTests : IDisposable
{
    private const string IncomingTraceparent = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";

    private readonly ActivityRecorder _recorder = new();

    public void Dispose() => _recorder.Dispose();

    [Fact]
    public void Consumer_activity_is_a_child_of_the_kafka_traceparent_header()
    {
        var headers = new Headers { { KafkaTraceContext.HeaderName, Encoding.UTF8.GetBytes(IncomingTraceparent) } };

        using (var activity = KafkaTraceContext.StartConsume(EventTopics.Appointments, 2, 41, headers).ShouldNotBeNull())
        {
            activity.Kind.ShouldBe(ActivityKind.Consumer);
            activity.ParentId.ShouldBe(IncomingTraceparent);
            activity.TraceId.ToHexString().ShouldBe("4bf92f3577b34da6a3ce929d0e0e4736");
            activity.GetTagItem("messaging.destination.name").ShouldBe(EventTopics.Appointments);
            activity.GetTagItem("messaging.kafka.offset").ShouldBe(41L);
        }

        _recorder.Stopped.ShouldContain(stopped => stopped.DisplayName == $"{EventTopics.Appointments} process");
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

        using var activity = KafkaTraceContext.StartConsume(EventTopics.Records, 0, 1, headers).ShouldNotBeNull();

        activity.ParentId.ShouldBeNull();
        KafkaTraceContext.ReadTraceparent(null).ShouldBeNull();
    }

    [Fact]
    public void Outbox_rows_store_the_current_traceparent()
    {
        using var request = BillingTelemetry.ActivitySource.StartActivity("request").ShouldNotBeNull();
        var invoice = TestInvoices.Issued();

        var message = InvoiceEventFactory.CreateMessage(invoice, invoice.DrainStatusChanges().Single());

        message.Traceparent.ShouldBe(request.Id);
        message.Traceparent.ShouldStartWith($"00-{request.TraceId.ToHexString()}-");
    }

    [Fact]
    public void Outbox_rows_without_a_current_activity_have_no_traceparent()
    {
        Activity.Current = null;
        var invoice = TestInvoices.Issued();

        InvoiceEventFactory.CreateMessage(invoice, invoice.DrainStatusChanges().Single()).Traceparent.ShouldBeNull();
        new OutboxMessage(Guid.NewGuid(), "t", "k", "e", "{}", DateTimeOffset.UnixEpoch, new string('x', OutboxMessage.MaxTraceparentLength + 1))
            .Traceparent.ShouldBeNull();
    }

    [Fact]
    public void Publish_activity_continues_the_stored_trace_and_its_id_becomes_the_kafka_header()
    {
        var message = new OutboxMessage(Guid.NewGuid(), EventTopics.Billing, "key", EventTypes.InvoiceIssued, "{}", DateTimeOffset.UnixEpoch, IncomingTraceparent);

        using var activity = KafkaTraceContext.StartPublish(message.Topic, message.MessageKey, message.Id, message.Traceparent).ShouldNotBeNull();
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
        var message = new OutboxMessage(Guid.NewGuid(), EventTopics.Billing, "key", EventTypes.InvoiceIssued, "{}", DateTimeOffset.UnixEpoch);

        var kafkaMessage = KafkaOutboxPublisher.ToKafkaMessage(message, null);

        kafkaMessage.Headers.Select(header => header.Key).ShouldBe(["content-type"]);
    }

    [Fact]
    public void Database_commands_are_traced_only_inside_an_activity()
    {
        using var command = new NpgsqlCommand("SELECT 1");
        Activity.Current = null;
        BillingDatabase.IsTracedCommand(command).ShouldBeFalse();

        using var activity = BillingTelemetry.ActivitySource.StartActivity("work");
        BillingDatabase.IsTracedCommand(command).ShouldBeTrue();
    }
}
