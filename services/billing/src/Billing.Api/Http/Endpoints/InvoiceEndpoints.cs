using System.Security.Claims;
using Billing.Api.Application.Access;
using Billing.Api.Application.Invoices;
using Billing.Api.Http.Auth;
using Billing.Api.Http.Contracts;
using Billing.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Billing.Api.Http.Endpoints;

public static class InvoiceEndpoints
{
    public static RouteGroupBuilder MapInvoiceEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        var invoices = api.MapGroup("/invoices").WithTags("Invoices");

        invoices.MapGet("/", ListInvoicesAsync)
            .WithName("ListInvoices")
            .RequireAuthorization(BillingPolicies.AnyUser);
        invoices.MapGet("/{id:guid}", GetInvoiceAsync)
            .WithName("GetInvoice")
            .RequireAuthorization(BillingPolicies.AnyUser);
        invoices.MapPost("/{id:guid}/issue", IssueInvoiceAsync)
            .WithName("IssueInvoice")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        invoices.MapPost("/{id:guid}/void", VoidInvoiceAsync)
            .WithName("VoidInvoice")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        invoices.MapPost("/{id:guid}/pay", PayInvoiceAsync)
            .WithName("PayInvoice")
            .RequireAuthorization(BillingPolicies.InvoiceOwner);
        invoices.MapPost("/{id:guid}/lines", AddLineAsync)
            .WithName("AddInvoiceLine")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        invoices.MapDelete("/{id:guid}/lines/{lineId:guid}", RemoveLineAsync)
            .WithName("RemoveInvoiceLine")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        return api;
    }

    private static async Task<Ok<InvoicePageResponse>> ListInvoicesAsync(
        ClaimsPrincipal user,
        InvoiceQueries queries,
        string? status,
        Guid? petId,
        Guid? clinicId,
        int? page,
        int? pageSize,
        CancellationToken cancellationToken)
    {
        var filter = InvoiceListFilter.Create(status, petId, clinicId, page, pageSize);
        var result = await queries.ListAsync(user.ToCaller(), filter, cancellationToken);
        return TypedResults.Ok(result.ToPage());
    }

    private static async Task<Ok<InvoiceDetailResponse>> GetInvoiceAsync(
        Guid id,
        ClaimsPrincipal user,
        InvoiceQueries queries,
        CancellationToken cancellationToken)
    {
        var invoice = await queries.FindVisibleAsync(id, user.ToCaller(), cancellationToken)
            ?? throw new ResourceNotFoundException($"Invoice {id} was not found.");
        return TypedResults.Ok(invoice.ToDetail());
    }

    private static async Task<Ok<InvoiceDetailResponse>> IssueInvoiceAsync(
        Guid id,
        ClaimsPrincipal user,
        InvoiceCommandService commands,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await commands.IssueAsync(id, user.ToCaller(), cancellationToken)).ToDetail());

    private static async Task<Ok<InvoiceDetailResponse>> VoidInvoiceAsync(
        Guid id,
        ClaimsPrincipal user,
        InvoiceCommandService commands,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await commands.VoidAsync(id, user.ToCaller(), cancellationToken)).ToDetail());

    private static async Task<Ok<InvoiceDetailResponse>> PayInvoiceAsync(
        Guid id,
        PayInvoiceRequest request,
        ClaimsPrincipal user,
        InvoiceCommandService commands,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await commands.PayAsync(id, request.Method, user.ToCaller(), cancellationToken)).ToDetail());

    private static async Task<Ok<InvoiceDetailResponse>> AddLineAsync(
        Guid id,
        AddInvoiceLineRequest request,
        ClaimsPrincipal user,
        InvoiceCommandService commands,
        CancellationToken cancellationToken)
    {
        var command = new AddInvoiceLineCommand(request.Code, request.Description, request.Quantity, request.UnitPriceCents);
        var invoice = await commands.AddLineAsync(id, command, user.ToCaller(), cancellationToken);
        return TypedResults.Ok(invoice.ToDetail());
    }

    private static async Task<Ok<InvoiceDetailResponse>> RemoveLineAsync(
        Guid id,
        Guid lineId,
        ClaimsPrincipal user,
        InvoiceCommandService commands,
        CancellationToken cancellationToken) =>
        TypedResults.Ok((await commands.RemoveLineAsync(id, lineId, user.ToCaller(), cancellationToken)).ToDetail());
}
