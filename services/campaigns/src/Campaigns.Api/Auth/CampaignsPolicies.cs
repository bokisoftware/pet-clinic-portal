using Campaigns.Infrastructure.Auth;
using Microsoft.AspNetCore.Authorization;

namespace Campaigns.Api.Auth;

public static class CampaignsPolicies
{
    public const string AnyUser = "campaigns:any-user";
    public const string Staff = "campaigns:staff";

    public static AuthorizationBuilder AddCampaignsPolicies(this AuthorizationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        return builder
            .AddPolicy(AnyUser, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(CampaignsRoles.Owner, CampaignsRoles.Vet, CampaignsRoles.Admin))
            .AddPolicy(Staff, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(CampaignsRoles.Vet, CampaignsRoles.Admin));
    }
}
