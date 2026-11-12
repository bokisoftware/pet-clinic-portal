using System.Net.Mime;
using Billing.Api.Auth;
using Billing.Api.Routing;
using Billing.Application.Invoices;
using Billing.Application.Summaries;
using Billing.Contracts.Summaries;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Billing.Api.Controllers;

[Tags("Summary")]
public sealed class SummariesController(IInvoiceQueries queries) : BillingControllerBase
{
    [HttpGet(ApiRoutes.Summary, Name = OperationNames.GetRevenueSummary)]
    [Authorize(Policy = BillingPolicies.ClinicReporting)]
    [ProducesResponseType<RevenueSummary>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<RevenueSummary>> GetRevenueSummary(
        [FromServices] TimeProvider timeProvider,
        DateOnly? from,
        DateOnly? to,
        Guid? clinicId,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(timeProvider);
        var period = SummaryPeriod.Resolve(from, to, timeProvider.GetUtcNow());
        var clinic = InvoiceVisibility.ClinicScope(User.ToCaller(), clinicId);
        var figures = await queries.FiguresAsync(clinic, period, cancellationToken);
        return RevenueSummaryCalculator.Calculate([.. figures], period);
    }
}
