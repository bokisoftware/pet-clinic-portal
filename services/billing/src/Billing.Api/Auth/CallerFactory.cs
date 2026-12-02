using System.Security.Claims;
using Billing.Core.Models;
using PetPortal.Hosting.AspNetCore.Auth;
using PetPortal.Primitives;

namespace Billing.Api.Auth;

public static class CallerFactory
{
    public static Caller ToCaller(this ClaimsPrincipal principal)
    {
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

        var demoClaim = principal.FindFirstValue(BillingClaims.Demo);
        if (demoClaim is not null && string.IsNullOrWhiteSpace(demoClaim))
        {
            throw new InvalidCallerException("The token demo claim is empty.");
        }

        var demo = demoClaim;
        if (role == CallerRole.Admin && demo is not null && clinicId is null)
        {
            throw new InvalidCallerException("A demo admin token needs a clinicId.");
        }

        var isManager = principal.HasClaim(claim =>
            claim.Type == BillingClaims.Manager && bool.TryParse(claim.Value, out var manages) && manages);
        return new Caller(userId, role, clinicId, demo, isManager);
    }
}
