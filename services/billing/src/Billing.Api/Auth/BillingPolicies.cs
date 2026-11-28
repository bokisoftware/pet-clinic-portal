using Microsoft.AspNetCore.Authorization;

namespace Billing.Api.Auth;

public static class BillingPolicies
{
    public const string AnyUser = "billing:any-user";
    public const string ClinicStaff = "billing:clinic-staff";
    public const string ClinicManager = "billing:clinic-manager";
    public const string ClinicReporting = "billing:clinic-reporting";
    public const string InvoiceOwner = "billing:invoice-owner";

    public static AuthorizationBuilder AddBillingPolicies(this AuthorizationBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        return builder
            .AddPolicy(AnyUser, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(BillingRoles.Owner, BillingRoles.Vet, BillingRoles.Admin, BillingRoles.Service))
            .AddPolicy(ClinicStaff, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(BillingRoles.Vet)
                .RequireClaim(BillingClaims.ClinicId))
            .AddPolicy(ClinicManager, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(BillingRoles.Vet)
                .RequireClaim(BillingClaims.ClinicId)
                .RequireClaim(BillingClaims.Manager, "true", "True"))
            .AddPolicy(ClinicReporting, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(BillingRoles.Vet, BillingRoles.Admin, BillingRoles.Service))
            .AddPolicy(InvoiceOwner, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(BillingRoles.Owner));
    }
}
