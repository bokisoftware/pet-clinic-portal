using Billing.Application.Appointments;
using Billing.Application.BillableRecords;
using Billing.Application.IntegrationEvents;
using Billing.Application.Invoices;
using Billing.Application.PriceLists;
using Billing.Application.Scheduling;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Application.Tests.Support;

internal sealed class BillingHarness
{
    public BillingHarness(BillingOptions? options = null, DateTimeOffset? now = null, DemoPaymentPlan? demoPlan = null)
    {
        Clock = new FakeTimeProvider(now ?? new DateTimeOffset(2026, 10, 31, 12, 0, 0, TimeSpan.Zero));
        var provisioner = new PriceListProvisioner(Store);
        Processor = new IntegrationEventProcessor(
            Store,
            new AppointmentBillingHandler(Store, provisioner, Clock),
            new RecordBillingHandler(Store, Clock),
            new RecordRemovalHandler(Store),
            Clock);
        Scheduler = new InvoiceScheduler(
            Store,
            Options.Create(options ?? new BillingOptions()),
            demoPlan ?? DemoPaymentPlan.None,
            Clock);
        Commands = new InvoiceCommandService(Store, Clock);
        PriceLists = new PriceListService(Store, Clock);
    }

    public InMemoryBillingStore Store { get; } = new();

    public FakeTimeProvider Clock { get; }

    public IntegrationEventProcessor Processor { get; }

    public InvoiceScheduler Scheduler { get; }

    public InvoiceCommandService Commands { get; }

    public PriceListService PriceLists { get; }

    public async Task ProcessAsync(params CloudEventEnvelope[] envelopes)
    {
        foreach (var envelope in envelopes)
        {
            await Processor.ProcessAsync(envelope, CancellationToken.None);
        }
    }
}
