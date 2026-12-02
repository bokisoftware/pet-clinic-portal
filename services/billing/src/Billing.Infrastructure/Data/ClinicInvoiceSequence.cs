namespace Billing.Infrastructure.Data;

public sealed class ClinicInvoiceSequence
{
    public Guid ClinicId { get; set; }

    public int Year { get; set; }

    public long LastNumber { get; set; }

    public string? Prefix { get; set; }
}
