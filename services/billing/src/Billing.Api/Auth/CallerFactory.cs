using System.Security.Claims;
using Billing.Application.Access;
using PetPortal.BuildingBlocks.Api.Auth;

namespace Billing.Api.Auth;

public static class CallerFactory
{
    public static Caller ToCaller(this ClaimsPrincipal principal)
    {
        ArgumentNullException.ThrowIfNull(principal);
        if (!Guid.TryParse(principal.FindFirstValue(BillingClaims.Subject), out var userId))
        {
            throw new InvalidCallerException("The token subject is not a user id.");
        }

        var role = principal.FindFirstValue(BillingClaims.Role) switch
        {
            BillingRoles.Owner => CallerRole.Owner,
            BillingRoles.Vet => CallerRole.Vet,
            BillingRoles.Admin => CallerRole.Admin,
            BillingRoles.Service => CallerRole.Service,
            _ => throw new InvalidCallerException("The token role is not known."),
        };

        var clinicClaim = principal.FindFirstValue(BillingClaims.ClinicId);
        Guid? clinicId = Guid.TryParse(clinicClaim, out var parsedClinicId) ? parsedClinicId : null;
        if (role == CallerRole.Vet && clinicId is null)
        {
            throw new InvalidCallerException("A vet token needs a clinicId.");
        }

        return new Caller(userId, role, clinicId);
    }
}
