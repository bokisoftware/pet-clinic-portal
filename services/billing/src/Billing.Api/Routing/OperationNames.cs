namespace Billing.Api.Routing;

public static class OperationNames
{
    public const string ListInvoices = "listInvoices";
    public const string ListPetInvoices = "listPetInvoices";
    public const string GetInvoice = "getInvoice";
    public const string IssueInvoice = "issueInvoice";
    public const string VoidInvoice = "voidInvoice";
    public const string PayInvoice = "payInvoice";
    public const string AddInvoiceLine = "addInvoiceLine";
    public const string RemoveInvoiceLine = "removeInvoiceLine";
    public const string GetPriceList = "getPriceList";
    public const string ReplacePriceList = "replacePriceList";
    public const string GetRevenueSummary = "getRevenueSummary";
}
