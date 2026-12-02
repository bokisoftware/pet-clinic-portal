using Billing.Core.Entities;
using Billing.Core.Interfaces;
using Billing.Core.Services;
using PetPortal.Messaging.Abstractions.IntegrationEvents;
using PetPortal.Messaging.Abstractions.Outbox;

namespace Billing.Core.Tests.Support;

internal sealed class InMemoryBillingStore : IBillingStore
{
    private readonly Dictionary<(Guid ClinicId, int Year), long> _sequences = [];
    private readonly Dictionary<Guid, string> _prefixes = [];

    public InMemoryBillingStore()
    {
        Invoices = new InvoiceRepository(this);
        PriceLists = new PriceListRepository(this);
        BillableRecords = new BillableRecordRepository(this);
        ProcessedEvents = new ProcessedEventLog(this);
        InvoiceNumbers = new NumberAllocator(this);
    }

    public List<Invoice> InvoiceRows { get; } = [];

    public List<PriceList> PriceListRows { get; } = [];

    public List<BillableRecord> RecordRows { get; } = [];

    public List<ProcessedEvent> ProcessedRows { get; } = [];

    public List<OutboxMessage> OutboxRows { get; } = [];

    public int TransactionCount { get; private set; }

    public IInvoiceRepository Invoices { get; }

    public IPriceListRepository PriceLists { get; }

    public IBillableRecordRepository BillableRecords { get; }

    public IProcessedEventLog ProcessedEvents { get; }

    public IInvoiceNumberAllocator InvoiceNumbers { get; }

    public async Task<TResult> InTransactionAsync<TResult>(Func<CancellationToken, Task<TResult>> work, CancellationToken cancellationToken)
    {
        TransactionCount++;
        return await work(cancellationToken);
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        OutboxRows.AddRange(InvoiceEventFactory.DrainMessages(InvoiceRows));
        return Task.CompletedTask;
    }

    private sealed class InvoiceRepository(InMemoryBillingStore store) : IInvoiceRepository
    {
        public Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken) =>
            Task.FromResult(store.InvoiceRows.FirstOrDefault(invoice => invoice.Id == invoiceId));

        public Task<bool> ExistsForAppointmentAsync(Guid appointmentId, CancellationToken cancellationToken) =>
            Task.FromResult(store.InvoiceRows.Exists(invoice => invoice.AppointmentId == appointmentId && !invoice.IsFollowUp));

        public Task<Invoice?> FindBilledForPetOnDayAsync(Guid clinicId, Guid petId, DateOnly serviceDate, CancellationToken cancellationToken) =>
            Task.FromResult(store.InvoiceRows
                .Where(invoice => invoice.ClinicId == clinicId
                    && invoice.PetId == petId
                    && invoice.ServiceDate == serviceDate
                    && invoice.Status is InvoiceStatus.Issued or InvoiceStatus.Paid)
                .OrderBy(invoice => invoice.IsFollowUp)
                .ThenBy(invoice => invoice.CreatedAt)
                .FirstOrDefault());

        public Task<bool> AnyForClinicAsync(Guid clinicId, CancellationToken cancellationToken) =>
            Task.FromResult(store.InvoiceRows.Exists(invoice => invoice.ClinicId == clinicId));

        public Task<Invoice?> FindDraftForPetOnDayAsync(Guid clinicId, Guid petId, DateOnly serviceDate, CancellationToken cancellationToken) =>
            Task.FromResult(store.InvoiceRows
                .Where(invoice => invoice.ClinicId == clinicId && invoice.PetId == petId && invoice.ServiceDate == serviceDate && invoice.Status == InvoiceStatus.Draft)
                .OrderBy(invoice => invoice.CreatedAt)
                .FirstOrDefault());

        public Task<IReadOnlyList<Invoice>> ListDraftsDueAsync(
            DateTimeOffset endedBefore,
            DateTimeOffset receivedBefore,
            int limit,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<Invoice>>(store.InvoiceRows
                .Where(invoice => invoice.Status == InvoiceStatus.Draft
                    && invoice.AppointmentEndsAt <= endedBefore
                    && invoice.ReceivedAt <= receivedBefore)
                .OrderBy(invoice => invoice.AppointmentEndsAt)
                .Take(limit)
                .ToList());

        public Task<IReadOnlyList<Invoice>> ListIssuedBeforeAsync(
            DateTimeOffset issuedBefore,
            IReadOnlyCollection<Guid> exceptAppointmentIds,
            int limit,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<Invoice>>(store.InvoiceRows
                .Where(invoice => invoice.Status == InvoiceStatus.Issued
                    && invoice.IssuedAt <= issuedBefore
                    && !exceptAppointmentIds.Contains(invoice.AppointmentId))
                .OrderBy(invoice => invoice.IssuedAt)
                .Take(limit)
                .ToList());

        public void Add(Invoice invoice) => store.InvoiceRows.Add(invoice);
    }

    private sealed class PriceListRepository(InMemoryBillingStore store) : IPriceListRepository
    {
        public Task<PriceList?> FindByClinicAsync(Guid clinicId, CancellationToken cancellationToken) =>
            Task.FromResult(store.PriceListRows.FirstOrDefault(priceList => priceList.ClinicId == clinicId));

        public void Add(PriceList priceList) => store.PriceListRows.Add(priceList);
    }

    private sealed class BillableRecordRepository(InMemoryBillingStore store) : IBillableRecordRepository
    {
        public Task<bool> ExistsAsync(string sourceKey, CancellationToken cancellationToken) =>
            Task.FromResult(store.RecordRows.Exists(record => record.SourceKey == sourceKey));

        public Task<IReadOnlyList<BillableRecord>> ListUnattachedForPetBetweenAsync(
            Guid clinicId,
            Guid petId,
            DateTimeOffset from,
            DateTimeOffset before,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<BillableRecord>>(store.RecordRows
                .Where(record => record.ClinicId == clinicId && record.PetId == petId && record.OccurredAt >= from && record.OccurredAt < before && !record.IsAttached)
                .ToList());

        public Task<IReadOnlyList<BillableRecord>> ListForRecordAsync(Guid recordId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<BillableRecord>>(store.RecordRows.Where(record => record.RecordId == recordId).ToList());

        public void Add(BillableRecord record) => store.RecordRows.Add(record);

        public void Remove(BillableRecord record) => store.RecordRows.Remove(record);
    }

    private sealed class ProcessedEventLog(InMemoryBillingStore store) : IProcessedEventLog
    {
        public Task<bool> ContainsAsync(Guid eventId, CancellationToken cancellationToken) =>
            Task.FromResult(store.ProcessedRows.Exists(processed => processed.EventId == eventId));

        public void Add(ProcessedEvent processedEvent) => store.ProcessedRows.Add(processedEvent);
    }

    private sealed class NumberAllocator(InMemoryBillingStore store) : IInvoiceNumberAllocator
    {
        public Task<string> NextNumberAsync(Guid clinicId, string? clinicName, int year, CancellationToken cancellationToken)
        {
            var next = store._sequences.GetValueOrDefault((clinicId, year)) + 1;
            store._sequences[(clinicId, year)] = next;
            if (!store._prefixes.TryGetValue(clinicId, out var prefix))
            {
                prefix = ClinicPrefix.For(clinicId, clinicName);
                store._prefixes[clinicId] = prefix;
            }

            return Task.FromResult(InvoiceNumber.Format(prefix, year, next));
        }
    }
}
