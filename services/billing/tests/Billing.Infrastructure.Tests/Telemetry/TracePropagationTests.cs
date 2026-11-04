using System.Diagnostics;
using Billing.Application.Invoices;
using Billing.Domain.Tests.Support;
using Billing.Infrastructure.Telemetry;
using PetPortal.BuildingBlocks.Application.Outbox;
using PetPortal.BuildingBlocks.Infrastructure.Tests.Support;

namespace Billing.Infrastructure.Tests.Telemetry;

public sealed class TracePropagationTests : IDisposable
{
    private readonly ActivityRecorder _recorder = new(BillingDiagnostics.SourceName);

    public void Dispose() => _recorder.Dispose();

    [Fact]
    public void Outbox_rows_store_the_current_traceparent()
    {
        using var request = BillingDiagnostics.ActivitySource.StartActivity("request").ShouldNotBeNull();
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
}
