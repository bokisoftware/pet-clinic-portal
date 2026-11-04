using Billing.Application.Access;
using Billing.Domain.Invoices;

namespace Billing.Application.Invoices;

public static class InvoiceVisibility
{
    public static IQueryable<Invoice> VisibleTo(this IQueryable<Invoice> invoices, Caller caller, Guid? requestedClinicId = null)
    {
        ArgumentNullException.ThrowIfNull(caller);
        if (caller.SeesEveryClinic)
        {
            return requestedClinicId is { } requested ? invoices.Where(invoice => invoice.ClinicId == requested) : invoices;
        }

        return caller.Role switch
        {
            CallerRole.Owner => invoices.Where(invoice =>
                invoice.OwnerUserId == caller.UserId && invoice.Status != InvoiceStatus.Draft),
            CallerRole.Vet when caller.ClinicId is { } clinicId => invoices.Where(invoice => invoice.ClinicId == clinicId),
            _ => invoices.Where(invoice => false),
        };
    }

    public static bool CanView(Invoice invoice, Caller caller)
    {
        ArgumentNullException.ThrowIfNull(invoice);
        return new[] { invoice }.AsQueryable().VisibleTo(caller).Any();
    }

    public static bool CanManage(Invoice invoice, Caller caller)
    {
        ArgumentNullException.ThrowIfNull(invoice);
        ArgumentNullException.ThrowIfNull(caller);
        return caller.Role == CallerRole.Vet && caller.ClinicId == invoice.ClinicId;
    }

    public static bool CanPay(Invoice invoice, Caller caller)
    {
        ArgumentNullException.ThrowIfNull(invoice);
        ArgumentNullException.ThrowIfNull(caller);
        return caller.Role == CallerRole.Owner && CanView(invoice, caller);
    }

    public static Guid? ClinicScope(Caller caller, Guid? requestedClinicId)
    {
        ArgumentNullException.ThrowIfNull(caller);
        if (caller.SeesEveryClinic)
        {
            return requestedClinicId;
        }

        return caller.Role == CallerRole.Vet ? caller.ClinicId : null;
    }
}
