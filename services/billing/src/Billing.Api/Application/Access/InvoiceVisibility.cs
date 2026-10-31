using Billing.Api.Domain;

namespace Billing.Api.Application.Access;

public static class InvoiceVisibility
{
    public static IQueryable<Invoice> VisibleTo(this IQueryable<Invoice> invoices, Caller caller, Guid? requestedClinicId = null)
    {
        ArgumentNullException.ThrowIfNull(caller);
        return caller.Role switch
        {
            CallerRole.Owner => invoices.Where(invoice =>
                invoice.OwnerUserId == caller.UserId && invoice.Status != InvoiceStatus.Draft),
            CallerRole.Vet when caller.ClinicId is { } clinicId => invoices.Where(invoice => invoice.ClinicId == clinicId),
            CallerRole.Admin or CallerRole.Service when requestedClinicId is { } clinicId =>
                invoices.Where(invoice => invoice.ClinicId == clinicId),
            CallerRole.Admin or CallerRole.Service => invoices,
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
        return caller.Role == CallerRole.Owner && caller.UserId == invoice.OwnerUserId;
    }

    public static Guid? ClinicScope(Caller caller, Guid? requestedClinicId)
    {
        ArgumentNullException.ThrowIfNull(caller);
        return caller.Role switch
        {
            CallerRole.Vet => caller.ClinicId,
            CallerRole.Admin or CallerRole.Service => requestedClinicId,
            _ => null,
        };
    }
}
