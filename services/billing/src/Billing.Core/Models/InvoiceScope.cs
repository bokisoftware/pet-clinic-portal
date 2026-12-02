using Billing.Core.Entities;

namespace Billing.Core.Models;

public sealed record InvoiceScope(Guid? ClinicId, Guid? OwnerUserId, bool HidesDrafts, bool IsEmpty)
{
    public static InvoiceScope Everything { get; } = new(null, null, false, false);

    public static InvoiceScope Nothing { get; } = new(null, null, false, true);

    public static InvoiceScope OfClinic(Guid clinicId) => new(clinicId, null, false, false);

    public static InvoiceScope OfOwner(Guid ownerUserId) => new(null, ownerUserId, true, false);

    public bool Includes(Invoice invoice)
    {
        if (IsEmpty)
        {
            return false;
        }

        if (ClinicId is { } clinicId && invoice.ClinicId != clinicId)
        {
            return false;
        }

        if (OwnerUserId is { } ownerUserId && invoice.OwnerUserId != ownerUserId)
        {
            return false;
        }

        return !(HidesDrafts && invoice.Status == InvoiceStatus.Draft);
    }
}
