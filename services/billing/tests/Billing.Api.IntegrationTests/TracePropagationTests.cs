using System.Collections.Concurrent;
using System.Diagnostics;
using Billing.Api.IntegrationTests.Support;
using Billing.Application.IntegrationEvents;
using Billing.Contracts.Invoices.Events;
using Billing.Infrastructure.Telemetry;

namespace Billing.Api.IntegrationTests;

[Collection(BillingServiceGroup.Name)]
public sealed class TracePropagationTests(BillingServiceFixture fixture)
{
    private readonly BillingClient _client = new(fixture.Factory.CreateClient());

    [Fact]
    public async Task Trace_from_the_consumed_event_continues_on_the_published_invoice_event()
    {
        var stopped = new ConcurrentQueue<Activity>();
        using var listener = new ActivityListener
        {
            ShouldListenTo = source => source.Name == BillingDiagnostics.SourceName,
            Sample = (ref ActivityCreationOptions<ActivityContext> _) => ActivitySamplingResult.AllDataAndRecorded,
            ActivityStopped = stopped.Enqueue,
        };
        ActivitySource.AddActivityListener(listener);
        var traceId = ActivityTraceId.CreateRandom();
        var incoming = $"00-{traceId.ToHexString()}-{ActivitySpanId.CreateRandom().ToHexString()}-01";
        var clinic = TestClinic.Create();
        var appointmentId = Guid.NewGuid();

        await fixture.Events.AppointmentAsync(clinic, "no_show", appointmentId, DateTimeOffset.UtcNow.AddHours(-2), traceparent: incoming);

        var invoice = await Eventually.ValueAsync(() => _client.FindInvoiceForAppointmentAsync(appointmentId, TestTokens.Vet(clinic)));
        var (_, traceparent) = await fixture.BillingTopic.WaitForMessageAsync(invoice.Id, InvoiceEvents.Issued);

        var consume = stopped.Single(activity => activity.ParentId == incoming);
        consume.Kind.ShouldBe(ActivityKind.Consumer);
        consume.GetTagItem("cloudevents.event_type").ShouldBe(EventTypes.AppointmentNoShow);
        var published = ActivityContext.Parse(traceparent.ShouldNotBeNull(), null);
        published.TraceId.ShouldBe(traceId);
        await Eventually.TrueAsync(() => Task.FromResult(stopped.Any(activity =>
            activity.Kind == ActivityKind.Producer && activity.SpanId == published.SpanId && activity.ParentId == consume.Id)));
    }
}
