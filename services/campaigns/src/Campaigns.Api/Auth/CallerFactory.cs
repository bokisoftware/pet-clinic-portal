using System.Security.Claims;
using Campaigns.Application.Access;
using Campaigns.Infrastructure.Auth;
using PetPortal.BuildingBlocks.Api.Auth;

namespace Campaigns.Api.Auth;

public static class CallerFactory
{
    public static Caller ToCaller(this ClaimsPrincipal principal)
    {
        ArgumentNullException.ThrowIfNull(principal);
        if (!Guid.TryParse(principal.FindFirstValue(CampaignsClaims.Subject), out var userId))
        {
            throw new InvalidCallerException("The token subject is not a user id.");
        }

        var role = principal.FindFirstValue(CampaignsClaims.Role) switch
        {
            CampaignsRoles.Owner => CallerRole.Owner,
            CampaignsRoles.Vet => CallerRole.Vet,
            CampaignsRoles.Admin => CallerRole.Admin,
            CampaignsRoles.Service => CallerRole.Service,
            _ => throw new InvalidCallerException("The token role is not known."),
        };

        var clinicClaim = principal.FindFirstValue(CampaignsClaims.ClinicId);
        Guid? clinicId = Guid.TryParse(clinicClaim, out var parsedClinicId) ? parsedClinicId : null;
        if (role == CallerRole.Vet && clinicId is null)
        {
            throw new InvalidCallerException("A vet token needs a clinicId.");
        }

        var demo = principal.FindFirstValue(CampaignsClaims.Demo);
        return new Caller(userId, role, clinicId, string.IsNullOrWhiteSpace(demo) ? null : demo);
    }
}
