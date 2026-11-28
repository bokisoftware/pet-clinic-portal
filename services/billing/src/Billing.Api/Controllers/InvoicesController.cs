using System.Net.Mime;
using Billing.Api.Auth;
using Billing.Api.Mapping;
using Billing.Api.Routing;
using Billing.Application.Access;
using Billing.Application.Invoices;
using Billing.Contracts.Invoices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Billing.Api.Controllers;

[Tags("Invoices")]
public sealed class InvoicesController(IInvoiceQueries queries, InvoiceCommandService commands) : BillingControllerBase
{
    [HttpGet(ApiRoutes.Invoices, Name = OperationNames.ListInvoices)]
    [Authorize(Policy = BillingPolicies.AnyUser)]
    [ProducesResponseType<InvoicePageResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<InvoicePageResponse>> ListInvoices(
        string? status,
        Guid? petId,
        Guid? clinicId,
        int? page,
        int? pageSize,
        CancellationToken cancellationToken)
    {
        var filter = InvoiceListFilter.Create(status, petId, clinicId, page, pageSize);
        var result = await queries.ListAsync(User.ToCaller(), filter, cancellationToken);
        return result.ToPage();
    }

    [HttpGet(ApiRoutes.PetInvoices, Name = OperationNames.ListPetInvoices)]
    [Authorize(Policy = BillingPolicies.AnyUser)]
    [ProducesResponseType<List<InvoiceSummaryResponse>>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<List<InvoiceSummaryResponse>>> ListPetInvoices(Guid petId, CancellationToken cancellationToken)
    {
        var invoices = await queries.ListForPetAsync(User.ToCaller(), petId, cancellationToken);
        return invoices.Select(invoice => invoice.ToSummary()).ToList();
    }

    [HttpGet(ApiRoutes.Invoice, Name = OperationNames.GetInvoice)]
    [Authorize(Policy = BillingPolicies.AnyUser)]
    [ProducesResponseType<InvoiceDetailResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<InvoiceDetailResponse>> GetInvoice(Guid id, CancellationToken cancellationToken)
    {
        var invoice = await queries.FindVisibleAsync(id, User.ToCaller(), cancellationToken)
            ?? throw ResourceNotFoundException.Invoice(id);
        return invoice.ToDetail();
    }

    [HttpPost(ApiRoutes.IssueInvoice, Name = OperationNames.IssueInvoice)]
    [Authorize(Policy = BillingPolicies.ClinicStaff)]
    [ProducesResponseType<InvoiceDetailResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<InvoiceDetailResponse>> IssueInvoice(Guid id, CancellationToken cancellationToken) =>
        (await commands.IssueAsync(id, User.ToCaller(), cancellationToken)).ToDetail();

    [HttpPost(ApiRoutes.VoidInvoice, Name = OperationNames.VoidInvoice)]
    [Authorize(Policy = BillingPolicies.ClinicManager)]
    [ProducesResponseType<InvoiceDetailResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<InvoiceDetailResponse>> VoidInvoice(Guid id, CancellationToken cancellationToken) =>
        (await commands.VoidAsync(id, User.ToCaller(), cancellationToken)).ToDetail();

    [HttpPost(ApiRoutes.PayInvoice, Name = OperationNames.PayInvoice)]
    [Authorize(Policy = BillingPolicies.InvoiceOwner)]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType<InvoiceDetailResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<InvoiceDetailResponse>> PayInvoice(Guid id, PayInvoiceRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return (await commands.PayAsync(id, request.Method, User.ToCaller(), cancellationToken)).ToDetail();
    }

    [HttpPost(ApiRoutes.InvoiceLines, Name = OperationNames.AddInvoiceLine)]
    [Authorize(Policy = BillingPolicies.ClinicStaff)]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType<InvoiceDetailResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<InvoiceDetailResponse>> AddInvoiceLine(Guid id, AddInvoiceLineRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        var command = new AddInvoiceLineCommand(request.Code, request.Description, request.Quantity, request.UnitPriceCents);
        var invoice = await commands.AddLineAsync(id, command, User.ToCaller(), cancellationToken);
        return invoice.ToDetail();
    }

    [HttpDelete(ApiRoutes.InvoiceLine, Name = OperationNames.RemoveInvoiceLine)]
    [Authorize(Policy = BillingPolicies.ClinicStaff)]
    [ProducesResponseType<InvoiceDetailResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    public async Task<ActionResult<InvoiceDetailResponse>> RemoveInvoiceLine(Guid id, Guid lineId, CancellationToken cancellationToken) =>
        (await commands.RemoveLineAsync(id, lineId, User.ToCaller(), cancellationToken)).ToDetail();
}
