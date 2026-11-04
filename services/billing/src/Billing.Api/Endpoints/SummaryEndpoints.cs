using System.Security.Claims;
using Billing.Api.Auth;
using Billing.Application.Invoices;
using Billing.Application.Summaries;
using Billing.Contracts.Summaries;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Billing.Api.Endpoints;

public static class SummaryEndpoints
{
    public static RouteGroupBuilder MapSummaryEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        api.MapGet("/summary", GetSummaryAsync)
            .WithTags("Summary")
            .WithName("getRevenueSummary")
            .RequireAuthorization(BillingPolicies.ClinicReporting);
        return api;
    }

    private static async Task<Ok<RevenueSummary>> GetSummaryAsync(
        ClaimsPrincipal user,
        IInvoiceQueries queries,
        TimeProvider timeProvider,
        DateOnly? from,
        DateOnly? to,
        Guid? clinicId,
        CancellationToken cancellationToken)
    {
        var period = SummaryPeriod.Resolve(from, to, timeProvider.GetUtcNow());
        var clinic = InvoiceVisibility.ClinicScope(user.ToCaller(), clinicId);
        var figures = await queries.FiguresAsync(clinic, period, cancellationToken);
        return TypedResults.Ok(RevenueSummaryCalculator.Calculate([.. figures], period));
    }
}
