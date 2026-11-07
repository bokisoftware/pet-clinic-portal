using Billing.Domain.Clinics;

namespace Billing.Domain.Invoices;

public sealed class Invoice
{
    public const int MaxPetNameLength = 200;
    public const int MaxLines = 50;

    private readonly List<InvoiceLine> _lines = [];
    private readonly List<InvoiceStatusChange> _pendingStatusChanges = [];

    private Invoice()
    {
        Number = string.Empty;
        PetName = string.Empty;
        Currency = string.Empty;
    }

    private Invoice(InvoiceHeader header, DateTimeOffset createdAt, DateTimeOffset receivedAt, Guid? followUpOfInvoiceId)
    {
        Id = header.InvoiceId;
        Number = header.Number;
        ClinicId = header.ClinicId;
        ClinicName = Domain.Clinics.ClinicName.Normalize(header.ClinicName);
        ClinicTimezone = ClinicTimeZone.Normalize(header.ClinicTimezone);
        AppointmentId = header.AppointmentId;
        PetId = header.PetId;
        PetName = header.PetName.Length > MaxPetNameLength ? header.PetName[..MaxPetNameLength] : header.PetName;
        OwnerUserId = header.OwnerUserId;
        Currency = header.Currency;
        ServiceDate = header.ServiceDate;
        AppointmentEndsAt = header.AppointmentEndsAt;
        Status = InvoiceStatus.Draft;
        CreatedAt = createdAt;
        ReceivedAt = receivedAt;
        FollowUpOfInvoiceId = followUpOfInvoiceId;
    }

    public Guid Id { get; private set; }

    public string Number { get; private set; }

    public Guid ClinicId { get; private set; }

    public string? ClinicName { get; private set; }

    public string? ClinicTimezone { get; private set; }

    public Guid AppointmentId { get; private set; }

    public Guid PetId { get; private set; }

    public string PetName { get; private set; }

    public Guid OwnerUserId { get; private set; }

    public string Currency { get; private set; }

    public DateOnly ServiceDate { get; private set; }

    public DateTimeOffset AppointmentEndsAt { get; private set; }

    public InvoiceStatus Status { get; private set; }

    public long TotalCents { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset ReceivedAt { get; private set; }

    public Guid? FollowUpOfInvoiceId { get; private set; }

    public bool IsFollowUp => FollowUpOfInvoiceId is not null;

    public bool HasRoomForLine => _lines.Count < MaxLines;

    public DateTimeOffset? IssuedAt { get; private set; }

    public DateTimeOffset? PaidAt { get; private set; }

    public DateTimeOffset? VoidedAt { get; private set; }

    public IReadOnlyList<InvoiceLine> Lines => _lines;

    public Payment? Payment { get; private set; }

    public IReadOnlyList<InvoiceStatusChange> PendingStatusChanges => _pendingStatusChanges;

    public static Invoice CreateDraft(InvoiceHeader header, DateTimeOffset createdAt, DateTimeOffset receivedAt)
    {
        ArgumentNullException.ThrowIfNull(header);
        return new Invoice(header, createdAt, receivedAt, null);
    }

    public Invoice CreateFollowUpDraft(Guid invoiceId, string number, DateTimeOffset createdAt, DateTimeOffset receivedAt)
    {
        if (Status is not (InvoiceStatus.Issued or InvoiceStatus.Paid))
        {
            throw new DomainRuleException("Only an issued or paid invoice gets a follow-up invoice.");
        }

        var header = new InvoiceHeader(
            InvoiceId: invoiceId,
            Number: number,
            ClinicId: ClinicId,
            ClinicName: ClinicName,
            ClinicTimezone: ClinicTimezone,
            AppointmentId: AppointmentId,
            PetId: PetId,
            PetName: PetName,
            OwnerUserId: OwnerUserId,
            Currency: Currency,
            ServiceDate: ServiceDate,
            AppointmentEndsAt: AppointmentEndsAt);
        return new Invoice(header, createdAt, receivedAt, Id);
    }

    public InvoiceLine AddLine(InvoiceLineSpec spec)
    {
        ArgumentNullException.ThrowIfNull(spec);
        EnsureStatus(InvoiceStatus.Draft, "Lines can only be added to a draft invoice.");
        spec.Validate();
        if (!HasRoomForLine)
        {
            throw new DomainRuleException($"An invoice holds at most {MaxLines} lines.");
        }

        var nextPosition = _lines.Count == 0 ? 1 : _lines.Max(line => line.Position) + 1;
        var line = new InvoiceLine(Guid.NewGuid(), nextPosition, spec);
        _lines.Add(line);
        RecalculateTotal();
        return line;
    }

    public void RemoveLine(Guid lineId)
    {
        EnsureStatus(InvoiceStatus.Draft, "Lines can only be removed from a draft invoice.");
        var line = _lines.FirstOrDefault(candidate => candidate.Id == lineId)
            ?? throw new DomainValidationException("lineId", "The invoice has no line with this id.");
        _lines.Remove(line);
        RecalculateTotal();
    }

    public bool HasLineFromSource(string sourceKey) => _lines.Exists(line => line.SourceKey == sourceKey);

    public void Issue(DateTimeOffset issuedAt, DateTimeOffset? announcedAt = null)
    {
        EnsureStatus(InvoiceStatus.Draft, "Only a draft invoice can be issued.");
        if (_lines.Count == 0)
        {
            throw new DomainRuleException("An invoice without lines cannot be issued.");
        }

        Status = InvoiceStatus.Issued;
        IssuedAt = issuedAt;
        RecordStatusChange(issuedAt, announcedAt);
    }

    public void Void(DateTimeOffset voidedAt, DateTimeOffset? announcedAt = null)
    {
        if (Status is not (InvoiceStatus.Draft or InvoiceStatus.Issued))
        {
            throw new DomainRuleException("Only a draft or issued invoice can be voided.");
        }

        Status = InvoiceStatus.Void;
        VoidedAt = voidedAt;
        RecordStatusChange(voidedAt, announcedAt);
    }

    public Payment Pay(string method, string reference, DateTimeOffset paidAt, DateTimeOffset? announcedAt = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(method);
        ArgumentException.ThrowIfNullOrWhiteSpace(reference);
        EnsureStatus(InvoiceStatus.Issued, "Only an issued invoice can be paid.");
        Payment = new Payment(Guid.NewGuid(), method, reference, TotalCents, Currency, paidAt);
        Status = InvoiceStatus.Paid;
        PaidAt = paidAt;
        RecordStatusChange(paidAt, announcedAt);
        return Payment;
    }

    public DateTimeOffset AutoIssueTime(TimeSpan delayAfterAppointment)
    {
        var dueAt = AppointmentEndsAt + delayAfterAppointment;
        return CreatedAt > dueAt ? CreatedAt : dueAt;
    }

    public void Finalise(DateTimeOffset finalisedAt, DateTimeOffset? announcedAt = null)
    {
        if (_lines.Count == 0)
        {
            Void(finalisedAt, announcedAt);
        }
        else
        {
            Issue(finalisedAt, announcedAt);
        }
    }

    public IReadOnlyList<InvoiceStatusChange> DrainStatusChanges()
    {
        var drained = _pendingStatusChanges.ToList();
        _pendingStatusChanges.Clear();
        return drained;
    }

    private void RecordStatusChange(DateTimeOffset occurredAt, DateTimeOffset? announcedAt) =>
        _pendingStatusChanges.Add(new InvoiceStatusChange(Status, occurredAt, announcedAt ?? occurredAt));

    private void EnsureStatus(InvoiceStatus expected, string message)
    {
        if (Status != expected)
        {
            throw new DomainRuleException(message);
        }
    }

    private void RecalculateTotal() => TotalCents = _lines.Sum(line => line.TotalCents);
}
