using Billing.Domain.Invoices;
using Billing.Domain.PriceLists;

namespace Billing.Domain.BillableRecords;

public sealed class BillableRecord
{
    public const int MaxSourceKeyLength = 80;

    private BillableRecord()
    {
        SourceKey = string.Empty;
        Code = string.Empty;
        Description = string.Empty;
    }

    public BillableRecord(
        string sourceKey,
        Guid recordId,
        Guid petId,
        Guid clinicId,
        string code,
        string description,
        DateTimeOffset occurredAt)
    {
        Id = Guid.NewGuid();
        SourceKey = sourceKey;
        RecordId = recordId;
        PetId = petId;
        ClinicId = clinicId;
        Code = code;
        Description = description;
        OccurredAt = occurredAt;
    }

    public Guid Id { get; private set; }

    public string SourceKey { get; private set; }

    public Guid RecordId { get; private set; }

    public Guid PetId { get; private set; }

    public Guid ClinicId { get; private set; }

    public string Code { get; private set; }

    public string Description { get; private set; }

    public DateTimeOffset OccurredAt { get; private set; }

    public Guid? InvoiceId { get; private set; }

    public bool IsAttached => InvoiceId is not null;

    public bool TryAttachTo(Invoice invoice, PriceList priceList)
    {
        ArgumentNullException.ThrowIfNull(invoice);
        ArgumentNullException.ThrowIfNull(priceList);
        if (!invoice.HasLineFromSource(SourceKey))
        {
            if (!invoice.HasRoomForLine)
            {
                return false;
            }

            invoice.AddLine(InvoiceLineSpec.FromPriceList(priceList, Code, description: Description, sourceKey: SourceKey));
        }

        InvoiceId = invoice.Id;
        return true;
    }
}
