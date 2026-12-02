using Billing.Core.Entities;
using Billing.Core.Interfaces;
using Billing.Core.Models;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Core.Services;

public sealed class RecordBillingHandler(IBillingStore store, TimeProvider timeProvider)
{
    public async Task HandleAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        var record = CloudEventParser.ReadData<RecordCreatedData>(envelope);
        var newRecords = new List<BillableRecord>();
        foreach (var billableRecord in BillableRecordExtractor.Extract(record))
        {
            if (!await store.BillableRecords.ExistsAsync(billableRecord.SourceKey, cancellationToken))
            {
                newRecords.Add(billableRecord);
                store.BillableRecords.Add(billableRecord);
            }
        }

        if (newRecords.Count == 0)
        {
            return;
        }

        var priceList = await store.PriceLists.FindByClinicAsync(record.ClinicId, cancellationToken);
        var serviceDate = ClinicTimeZone.LocalDate(record.OccurredAt, priceList?.ClinicTimezone);
        var target = await store.Invoices.FindDraftForPetOnDayAsync(record.ClinicId, record.PetId, serviceDate, cancellationToken)
            ?? await CreateFollowUpAsync(record, serviceDate, envelope.Time, cancellationToken);
        if (target is null)
        {
            return;
        }

        var pricing = priceList ?? PriceList.CreateDefault(target.ClinicId, target.Currency, envelope.Time);
        foreach (var billableRecord in newRecords)
        {
            if (!billableRecord.TryAttachTo(target, pricing))
            {
                return;
            }
        }
    }

    private async Task<Invoice?> CreateFollowUpAsync(
        RecordCreatedData record,
        DateOnly serviceDate,
        DateTimeOffset createdAt,
        CancellationToken cancellationToken)
    {
        var billed = await store.Invoices.FindBilledForPetOnDayAsync(record.ClinicId, record.PetId, serviceDate, cancellationToken);
        if (billed is null)
        {
            return null;
        }

        var number = await store.InvoiceNumbers.NextNumberAsync(billed.ClinicId, billed.ClinicName, billed.ServiceDate.Year, cancellationToken);
        var followUp = billed.CreateFollowUpDraft(
            Guid.CreateVersion7(createdAt),
            number,
            createdAt.ToUniversalTime(),
            timeProvider.GetUtcNow());
        store.Invoices.Add(followUp);
        return followUp;
    }
}
