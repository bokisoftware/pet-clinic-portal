using Billing.Api.Application.Events;
using Billing.Api.Application.Persistence;
using Billing.Api.Domain;

namespace Billing.Api.Application.Handlers;

public sealed class RecordBillingHandler(IBillingStore store)
{
    public async Task HandleAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(envelope);
        var record = CloudEventParser.ReadData<RecordCreatedData>(envelope);
        var billableRecords = BillableRecordExtractor.Extract(record);
        if (billableRecords.Count == 0)
        {
            return;
        }

        var draft = await store.Invoices.FindDraftForPetOnDayAsync(
            record.PetId,
            ServiceDay.Of(record.OccurredAt),
            cancellationToken);
        var priceList = draft is null
            ? null
            : await store.PriceLists.FindByClinicAsync(draft.ClinicId, cancellationToken);

        foreach (var billableRecord in billableRecords)
        {
            if (await store.BillableRecords.ExistsAsync(billableRecord.SourceKey, cancellationToken))
            {
                continue;
            }

            if (draft is not null)
            {
                billableRecord.AttachTo(draft, priceList ?? PriceList.CreateDefault(draft.ClinicId, draft.Currency, envelope.Time));
            }

            store.BillableRecords.Add(billableRecord);
        }
    }
}
