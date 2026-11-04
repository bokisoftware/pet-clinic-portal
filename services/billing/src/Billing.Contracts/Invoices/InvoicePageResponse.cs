namespace Billing.Contracts.Invoices;

public sealed record InvoicePageResponse(
    IReadOnlyList<InvoiceSummaryResponse> Items,
    int Total,
    int Page,
    int PageSize);
