namespace Billing.Api.Routing;

public static class ApiRoutes
{
    public const string Prefix = "/api/billing";

    public const string Invoices = "invoices";
    public const string PetInvoices = "pets/{petId:guid}/invoices";
    public const string Invoice = Invoices + "/{id:guid}";
    public const string IssueInvoice = Invoice + "/issue";
    public const string VoidInvoice = Invoice + "/void";
    public const string PayInvoice = Invoice + "/pay";
    public const string InvoiceLines = Invoice + "/lines";
    public const string InvoiceLine = InvoiceLines + "/{lineId:guid}";
    public const string PriceList = "price-list";
    public const string Summary = "summary";
}
