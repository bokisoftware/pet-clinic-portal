using Billing.Core.Dtos;
using Billing.Core.Entities;
using Billing.Core.Models;

namespace Billing.Api;

public static class ResponseMapping
{
    public static InvoiceSummaryResponse ToSummary(this Invoice invoice)
    {
        return new InvoiceSummaryResponse(
            invoice.Id,
            invoice.Number,
            invoice.Status,
            invoice.ClinicId,
            invoice.ClinicName,
            invoice.PetId,
            invoice.PetName,
            invoice.AppointmentId,
            invoice.FollowUpOfInvoiceId,
            invoice.TotalCents,
            invoice.Currency,
            invoice.IssuedAt,
            invoice.PaidAt,
            invoice.CreatedAt);
    }

    public static InvoiceDetailResponse ToDetail(this Invoice invoice)
    {
        return new InvoiceDetailResponse(
            invoice.Id,
            invoice.Number,
            invoice.Status,
            invoice.ClinicId,
            invoice.ClinicName,
            invoice.PetId,
            invoice.PetName,
            invoice.OwnerUserId,
            invoice.AppointmentId,
            invoice.FollowUpOfInvoiceId,
            invoice.ServiceDate,
            invoice.TotalCents,
            invoice.Currency,
            invoice.CreatedAt,
            invoice.IssuedAt,
            invoice.PaidAt,
            invoice.VoidedAt,
            invoice.Lines
                .OrderBy(line => line.Position)
                .Select(line => new InvoiceLineResponse(
                    line.Id,
                    line.Code,
                    line.Description,
                    line.Quantity,
                    line.UnitPriceCents,
                    line.TotalCents))
                .ToList(),
            invoice.Payment is { } payment
                ? new PaymentResponse(payment.Id, payment.Method, payment.Reference, payment.AmountCents, payment.Currency, payment.PaidAt)
                : null);
    }

    public static InvoicePageResponse ToPage(this PagedResult<Invoice> page)
    {
        return new InvoicePageResponse(
            page.Items.Select(ToSummary).ToList(),
            page.Total,
            page.Page,
            page.PageSize);
    }

    public static PriceListResponse ToResponse(this PriceList priceList)
    {
        return new PriceListResponse(
            priceList.ClinicId,
            priceList.ClinicName,
            priceList.ClinicTimezone,
            priceList.Currency,
            priceList.UpdatedAt,
            priceList.Items.Select(item => new PriceListItemDto(item.Code, item.Name, item.UnitPriceCents)).ToList());
    }

    public static ReplacePriceListCommand ToCommand(this ReplacePriceListRequest request) =>
        new(request.Items?.Select(item => new ReplacePriceListItem(item.Code, item.Name, item.UnitPriceCents)).ToList(), request.Currency);

    public static AddInvoiceLineCommand ToCommand(this AddInvoiceLineRequest request) =>
        new(request.Code, request.Description, request.Quantity, request.UnitPriceCents);
}
