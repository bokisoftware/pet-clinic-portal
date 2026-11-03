using Billing.Api.Application.Events;
using Billing.Api.Application.Handlers;
using Billing.Api.Application.Invoices;
using Billing.Api.Application.PriceLists;
using Billing.Api.Application.Scheduling;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace Billing.UnitTests.Support;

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
