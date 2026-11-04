namespace Billing.Contracts.Invoices.Events;

public static class InvoiceEvents
{
    public const string Topic = "petportal.billing";
    public const string Source = "/petportal/billing";
    public const string Issued = "petportal.invoice.issued.v1";
    public const string Paid = "petportal.invoice.paid.v1";
    public const string Void = "petportal.invoice.void.v1";
}
