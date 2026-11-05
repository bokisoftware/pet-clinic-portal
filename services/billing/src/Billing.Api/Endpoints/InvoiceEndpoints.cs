using System.Security.Claims;
using Billing.Api.Auth;
using Billing.Api.Mapping;
using Billing.Application.Access;
using Billing.Application.Invoices;
using Billing.Contracts.Invoices;
using Microsoft.AspNetCore.Http.HttpResults;
using PetPortal.Hosting.AspNetCore.OpenApi;

namespace Billing.Api.Endpoints;

public static class InvoiceEndpoints
{
    public static RouteGroupBuilder MapInvoiceEndpoints(this RouteGroupBuilder api)
    {
        ArgumentNullException.ThrowIfNull(api);
        var invoices = api.MapGroup("/invoices").WithTags("Invoices");

        invoices.MapGet("/", ListInvoicesAsync)
            .WithName("listInvoices")
            .AddOpenApiOperationTransformer(QueryEnumTransformer.Uses("status", nameof(InvoiceStatus)))
            .RequireAuthorization(BillingPolicies.AnyUser);
        api.MapGet("/pets/{petId:guid}/invoices", ListPetInvoicesAsync)
            .WithName("listPetInvoices")
            .WithTags("Invoices")
            .RequireAuthorization(BillingPolicies.AnyUser);
        invoices.MapGet("/{id:guid}", GetInvoiceAsync)
            .WithName("getInvoice")
            .RequireAuthorization(BillingPolicies.AnyUser);
        invoices.MapPost("/{id:guid}/issue", IssueInvoiceAsync)
            .WithName("issueInvoice")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        invoices.MapPost("/{id:guid}/void", VoidInvoiceAsync)
            .WithName("voidInvoice")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        invoices.MapPost("/{id:guid}/pay", PayInvoiceAsync)
            .WithName("payInvoice")
            .RequireAuthorization(BillingPolicies.InvoiceOwner);
        invoices.MapPost("/{id:guid}/lines", AddLineAsync)
            .WithName("addInvoiceLine")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        invoices.MapDelete("/{id:guid}/lines/{lineId:guid}", RemoveLineAsync)
            .WithName("removeInvoiceLine")
            .RequireAuthorization(BillingPolicies.ClinicStaff);
        return api;
    }

    private static async Task<Ok<InvoicePageResponse>> ListInvoicesAsync(
        ClaimsPrincipal user,
        IInvoiceQueries queries,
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

    private static async Task<Ok<List<InvoiceSummaryResponse>>> ListPetInvoicesAsync(
        Guid petId,
        ClaimsPrincipal user,
        IInvoiceQueries queries,
        CancellationToken cancellationToken)
    {
        var invoices = await queries.ListForPetAsync(user.ToCaller(), petId, cancellationToken);
        return TypedResults.Ok(invoices.Select(invoice => invoice.ToSummary()).ToList());
    }

    private static async Task<Ok<InvoiceDetailResponse>> GetInvoiceAsync(
        Guid id,
        ClaimsPrincipal user,
        IInvoiceQueries queries,
        CancellationToken cancellationToken)
    {
        var invoice = await queries.FindVisibleAsync(id, user.ToCaller(), cancellationToken)
            ?? throw ResourceNotFoundException.Invoice(id);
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
