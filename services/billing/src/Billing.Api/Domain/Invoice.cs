namespace Billing.Api.Domain;

public sealed class Invoice
{
    private readonly List<InvoiceLine> _lines = [];
    private readonly List<InvoiceStatusChange> _pendingStatusChanges = [];

    private Invoice()
    {
        Number = string.Empty;
        PetName = string.Empty;
        Currency = string.Empty;
    }

    private Invoice(InvoiceHeader header, DateTimeOffset createdAt)
    {
        Id = header.InvoiceId;
        Number = header.Number;
        ClinicId = header.ClinicId;
        ClinicName = Domain.ClinicName.Normalize(header.ClinicName);
        AppointmentId = header.AppointmentId;
        PetId = header.PetId;
        PetName = header.PetName;
        OwnerUserId = header.OwnerUserId;
        Currency = header.Currency;
        ServiceDate = header.ServiceDate;
        AppointmentEndsAt = header.AppointmentEndsAt;
        Status = InvoiceStatus.Draft;
        CreatedAt = createdAt;
    }

    public Guid Id { get; private set; }

    public string Number { get; private set; }

    public Guid ClinicId { get; private set; }

    public string? ClinicName { get; private set; }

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

    public DateTimeOffset? IssuedAt { get; private set; }

    public DateTimeOffset? PaidAt { get; private set; }

    public DateTimeOffset? VoidedAt { get; private set; }

    public IReadOnlyList<InvoiceLine> Lines => _lines;

    public Payment? Payment { get; private set; }

    public IReadOnlyList<InvoiceStatusChange> PendingStatusChanges => _pendingStatusChanges;

    public static Invoice CreateDraft(InvoiceHeader header, DateTimeOffset createdAt)
    {
        ArgumentNullException.ThrowIfNull(header);
        return new Invoice(header, createdAt);
    }

    public InvoiceLine AddLine(InvoiceLineSpec spec)
    {
        ArgumentNullException.ThrowIfNull(spec);
        EnsureStatus(InvoiceStatus.Draft, "Lines can only be added to a draft invoice.");
        spec.Validate();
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

    public void Issue(DateTimeOffset issuedAt)
    {
        EnsureStatus(InvoiceStatus.Draft, "Only a draft invoice can be issued.");
        if (_lines.Count == 0)
        {
            throw new DomainRuleException("An invoice without lines cannot be issued.");
        }

        Status = InvoiceStatus.Issued;
        IssuedAt = issuedAt;
        RecordStatusChange(issuedAt);
    }

    public void Void(DateTimeOffset voidedAt)
    {
        if (Status is not (InvoiceStatus.Draft or InvoiceStatus.Issued))
        {
            throw new DomainRuleException("Only a draft or issued invoice can be voided.");
        }

        Status = InvoiceStatus.Void;
        VoidedAt = voidedAt;
        RecordStatusChange(voidedAt);
    }

    public Payment Pay(string method, string reference, DateTimeOffset paidAt)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(method);
        ArgumentException.ThrowIfNullOrWhiteSpace(reference);
        EnsureStatus(InvoiceStatus.Issued, "Only an issued invoice can be paid.");
        Payment = new Payment(Guid.NewGuid(), method, reference, TotalCents, Currency, paidAt);
        Status = InvoiceStatus.Paid;
        PaidAt = paidAt;
        RecordStatusChange(paidAt);
        return Payment;
    }

    public IReadOnlyList<InvoiceStatusChange> DrainStatusChanges()
    {
        var drained = _pendingStatusChanges.ToList();
        _pendingStatusChanges.Clear();
        return drained;
    }

    private void RecordStatusChange(DateTimeOffset occurredAt) =>
        _pendingStatusChanges.Add(new InvoiceStatusChange(Status, occurredAt));

    private void EnsureStatus(InvoiceStatus expected, string message)
    {
        if (Status != expected)
        {
            throw new DomainRuleException(message);
        }
    }

    private void RecalculateTotal() => TotalCents = _lines.Sum(line => line.TotalCents);
}
