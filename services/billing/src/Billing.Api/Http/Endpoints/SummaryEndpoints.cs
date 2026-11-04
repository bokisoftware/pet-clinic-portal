using System.Security.Claims;
using Billing.Api.Application.Access;
using Billing.Api.Application.Summaries;
using Billing.Api.Http.Auth;
using Billing.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Billing.Api.Http.Endpoints;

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
        InvoiceQueries queries,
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
