using System.Net.Mime;
using Billing.Api.Auth;
using Billing.Api.Routing;
using Billing.Core.Dtos;
using Billing.Core.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Billing.Api.Controllers;

[Tags("Summary")]
public sealed class SummariesController(RevenueSummaryService summaries) : BillingControllerBase
{
    [HttpGet(ApiRoutes.Summary, Name = OperationNames.GetRevenueSummary)]
    [Authorize(Policy = BillingPolicies.ClinicReporting)]
    [ProducesResponseType<RevenueSummary>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<RevenueSummary>> GetRevenueSummary(
        DateOnly? from,
        DateOnly? to,
        Guid? clinicId,
        CancellationToken cancellationToken) =>
        await summaries.GetAsync(User.ToCaller(), from, to, clinicId, cancellationToken);
}
