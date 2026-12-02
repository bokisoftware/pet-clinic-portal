using Billing.Core.Entities;

namespace Billing.Core.Constants;

public static class InvoiceStatusNames
{
    public const string Draft = "draft";
    public const string Issued = "issued";
    public const string Paid = "paid";
    public const string Void = "void";

    public static string ToName(this InvoiceStatus status) => status switch
    {
        InvoiceStatus.Draft => Draft,
        InvoiceStatus.Issued => Issued,
        InvoiceStatus.Paid => Paid,
        InvoiceStatus.Void => Void,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null),
    };

    public static bool TryParse(string? name, out InvoiceStatus status)
    {
        switch (name)
        {
            case Draft:
                status = InvoiceStatus.Draft;
                return true;
            case Issued:
                status = InvoiceStatus.Issued;
                return true;
            case Paid:
                status = InvoiceStatus.Paid;
                return true;
            case Void:
                status = InvoiceStatus.Void;
                return true;
            default:
                status = default;
                return false;
        }
    }

    public static InvoiceStatus Parse(string name) =>
        TryParse(name, out var status) ? status : throw new FormatException($"Unknown invoice status '{name}'.");
}
