namespace Campaigns.Application.IntegrationEvents;

public sealed record InvoiceEventData
{
    public required Guid InvoiceId { get; init; }

    public required string InvoiceNumber { get; init; }

    public required Guid ClinicId { get; init; }

    public required Guid OwnerUserId { get; init; }

    public required long TotalCents { get; init; }

    public required string Currency { get; init; }
}
