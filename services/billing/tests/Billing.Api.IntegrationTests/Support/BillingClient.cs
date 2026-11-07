using Billing.Contracts.Invoices;

namespace Billing.Api.IntegrationTests.Support;

public sealed class BillingClient(HttpClient http) : ServiceClient(http)
{
    public Task<InvoiceDetailResponse> PostInvoiceAsync(string path, string token, object? body = null) =>
        SendJsonAsync<InvoiceDetailResponse>(HttpMethod.Post, path, token, body ?? new { });

    public Task<InvoiceSummaryResponse?> FindFollowUpAsync(Guid invoiceId, string token) =>
        FindVisibleAsync(token, invoice => invoice.FollowUpOfInvoiceId == invoiceId);

    public Task<InvoiceSummaryResponse?> FindInvoiceForAppointmentAsync(Guid appointmentId, string token) =>
        FindVisibleAsync(token, invoice => invoice.AppointmentId == appointmentId && invoice.FollowUpOfInvoiceId is null);

    private async Task<InvoiceSummaryResponse?> FindVisibleAsync(string token, Func<InvoiceSummaryResponse, bool> matches)
    {
        var page = await GetAsync<InvoicePageResponse>("/api/billing/invoices?pageSize=100", token);
        return page.Items.FirstOrDefault(matches);
    }
}
