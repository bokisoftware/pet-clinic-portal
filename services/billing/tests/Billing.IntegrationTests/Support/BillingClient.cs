using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Billing.Api.Http.Contracts;

namespace Billing.IntegrationTests.Support;

public sealed class BillingClient(HttpClient http)
{
    public static readonly JsonSerializerOptions Json = CreateJsonOptions();

    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string path, string? token, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path);
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body, options: Json);
        }

        return await http.SendAsync(request);
    }

    public async Task<T> GetAsync<T>(string path, string token)
    {
        using var response = await SendAsync(HttpMethod.Get, path, token);
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<T>(Json))!;
    }

    public async Task<InvoiceDetailResponse> PostInvoiceAsync(string path, string token, object? body = null)
    {
        using var response = await SendAsync(HttpMethod.Post, path, token, body ?? new { });
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<InvoiceDetailResponse>(Json))!;
    }

    public async Task<HttpStatusCode> StatusOfAsync(HttpMethod method, string path, string? token, object? body = null)
    {
        using var response = await SendAsync(method, path, token, body);
        return response.StatusCode;
    }

    public async Task<InvoiceSummaryResponse?> FindFollowUpAsync(Guid invoiceId, string token)
    {
        var page = await GetAsync<InvoicePageResponse>("/api/billing/invoices?pageSize=100", token);
        return page.Items.FirstOrDefault(invoice => invoice.FollowUpOfInvoiceId == invoiceId);
    }

    public Task<InvoiceSummaryResponse?> FindInvoiceForAppointmentAsync(Guid appointmentId, string token) =>
        FindAsync(appointmentId, token);

    private async Task<InvoiceSummaryResponse?> FindAsync(Guid appointmentId, string token)
    {
        var page = await GetAsync<InvoicePageResponse>("/api/billing/invoices?pageSize=100", token);
        return page.Items.FirstOrDefault(invoice => invoice.AppointmentId == appointmentId && invoice.FollowUpOfInvoiceId is null);
    }

    private static JsonSerializerOptions CreateJsonOptions()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        options.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
        return options;
    }
}
