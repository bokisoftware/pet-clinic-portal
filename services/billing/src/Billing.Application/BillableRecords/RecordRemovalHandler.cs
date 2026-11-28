using Billing.Application.Persistence;
using Billing.Domain.Invoices;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Application.BillableRecords;

public sealed class RecordRemovalHandler(IBillingStore store)
{
    public async Task HandleAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(envelope);
        var deleted = CloudEventParser.ReadData<RecordDeletedData>(envelope);
        foreach (var billable in await store.BillableRecords.ListForRecordAsync(deleted.RecordId, cancellationToken))
        {
            if (billable.InvoiceId is { } invoiceId)
            {
                var invoice = await store.Invoices.FindAsync(invoiceId, cancellationToken);
                if (invoice is not null && invoice.Status != InvoiceStatus.Draft)
                {
                    continue;
                }

                var line = invoice?.Lines.FirstOrDefault(candidate => candidate.SourceKey == billable.SourceKey);
                if (invoice is not null && line is not null)
                {
                    invoice.RemoveLine(line.Id);
                }
            }

            store.BillableRecords.Remove(billable);
        }
    }
}
