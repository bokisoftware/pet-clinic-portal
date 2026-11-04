namespace Billing.Domain.Invoices;

public sealed class Payment
{
    public const int MaxMethodLength = 16;
    public const int MaxReferenceLength = 64;

    private Payment()
    {
        Method = string.Empty;
        Reference = string.Empty;
        Currency = string.Empty;
    }

    internal Payment(Guid id, string method, string reference, long amountCents, string currency, DateTimeOffset paidAt)
    {
        Id = id;
        Method = method;
        Reference = reference;
        AmountCents = amountCents;
        Currency = currency;
        PaidAt = paidAt;
    }

    public Guid Id { get; private set; }

    public string Method { get; private set; }

    public string Reference { get; private set; }

    public long AmountCents { get; private set; }

    public string Currency { get; private set; }

    public DateTimeOffset PaidAt { get; private set; }
}
