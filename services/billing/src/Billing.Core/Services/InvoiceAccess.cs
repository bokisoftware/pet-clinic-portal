using Billing.Core.Entities;
using Billing.Core.Models;
using PetPortal.Primitives;

namespace Billing.Core.Services;

public static class InvoiceAccess
{
    public static InvoiceScope Scope(Caller caller, Guid? requestedClinicId = null)
    {
        if (caller.SeesEveryClinic)
        {
            return requestedClinicId is { } requested ? InvoiceScope.OfClinic(requested) : InvoiceScope.Everything;
        }

        if (caller.IsDemoAdmin)
        {
            return InvoiceScope.OfClinic(DemoClinic(caller, requestedClinicId));
        }

        return caller.Role switch
        {
            CallerRole.Owner => InvoiceScope.OfOwner(caller.UserId),
            CallerRole.Vet when caller.ClinicId is { } clinicId => InvoiceScope.OfClinic(clinicId),
            _ => InvoiceScope.Nothing,
        };
    }

    public static bool CanView(Invoice invoice, Caller caller) => Scope(caller).Includes(invoice);

    public static bool CanEdit(Invoice invoice, Caller caller) =>
        caller.Role == CallerRole.Vet && caller.ClinicId == invoice.ClinicId;

    public static bool CanVoid(Invoice invoice, Caller caller) => caller.IsManager && CanEdit(invoice, caller);

    public static bool CanPay(Invoice invoice, Caller caller) =>
        caller.Role == CallerRole.Owner && CanView(invoice, caller);

    public static Guid? ReportingClinic(Caller caller, Guid? requestedClinicId)
    {
        if (caller.SeesEveryClinic)
        {
            return requestedClinicId;
        }

        if (caller.IsDemoAdmin)
        {
            return DemoClinic(caller, requestedClinicId);
        }

        return caller.Role == CallerRole.Vet ? caller.ClinicId : null;
    }

    private static Guid DemoClinic(Caller caller, Guid? requestedClinicId)
    {
        var clinicId = caller.ClinicId ?? throw new ResourceNotFoundException("The clinic was not found.");
        if (requestedClinicId is { } requested && requested != clinicId)
        {
            throw new ResourceNotFoundException($"Clinic {requested} was not found.");
        }

        return clinicId;
    }
}
