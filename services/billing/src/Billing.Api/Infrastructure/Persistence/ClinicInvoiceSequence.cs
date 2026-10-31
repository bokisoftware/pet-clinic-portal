namespace Billing.Api.Infrastructure.Persistence;

public sealed class ClinicInvoiceSequence
{
    public Guid ClinicId { get; set; }

    public int Year { get; set; }

    public long LastNumber { get; set; }
}
