using Billing.Core.Constants;
using Billing.Core.Entities;
using Billing.Core.Interfaces;
using Billing.Core.Models;
using PetPortal.Primitives;

namespace Billing.Core.Services;

public sealed class InvoiceCommandService(IBillingStore store, TimeProvider timeProvider)
{
    public Task<Invoice> IssueAsync(Guid invoiceId, Caller caller, CancellationToken cancellationToken) =>
        ChangeAsync(invoiceId, caller, InvoiceAccess.CanEdit, invoice => invoice.Issue(timeProvider.GetUtcNow()), cancellationToken);

    public Task<Invoice> VoidAsync(Guid invoiceId, Caller caller, CancellationToken cancellationToken) =>
        ChangeAsync(invoiceId, caller, InvoiceAccess.CanVoid, invoice => invoice.Void(timeProvider.GetUtcNow()), cancellationToken);

    public Task<Invoice> RemoveLineAsync(Guid invoiceId, Guid lineId, Caller caller, CancellationToken cancellationToken) =>
        ChangeAsync(invoiceId, caller, InvoiceAccess.CanEdit, invoice => invoice.RemoveLine(lineId), cancellationToken);

    public async Task<Invoice> AddLineAsync(
        Guid invoiceId,
        AddInvoiceLineCommand command,
        Caller caller,
        CancellationToken cancellationToken)
    {
        var invoice = await LoadAsync(invoiceId, caller, InvoiceAccess.CanEdit, cancellationToken);
        var spec = await BuildLineSpecAsync(invoice, command, cancellationToken);
        invoice.AddLine(spec);
        await store.SaveChangesAsync(cancellationToken);
        return invoice;
    }

    public async Task<Invoice> PayAsync(Guid invoiceId, string? method, Caller caller, CancellationToken cancellationToken)
    {
        if (method != PaymentMethods.Card)
        {
            throw new DomainValidationException("method", $"Payment method must be '{PaymentMethods.Card}'.");
        }

        var invoice = await LoadAsync(invoiceId, caller, InvoiceAccess.CanPay, cancellationToken);
        var paidAt = timeProvider.GetUtcNow();
        invoice.Pay(method, PaymentReference.ForCard(paidAt), paidAt);
        await store.SaveChangesAsync(cancellationToken);
        return invoice;
    }

    private async Task<InvoiceLineSpec> BuildLineSpecAsync(
        Invoice invoice,
        AddInvoiceLineCommand command,
        CancellationToken cancellationToken)
    {
        var quantity = command.Quantity ?? 1;
        if (string.IsNullOrWhiteSpace(command.Code))
        {
            return CustomLineSpec(command, quantity);
        }

        var priceList = await store.PriceLists.FindByClinicAsync(invoice.ClinicId, cancellationToken);
        var item = priceList?.FindItem(command.Code)
            ?? throw new DomainValidationException("code", $"The clinic price list has no code '{command.Code}'.");
        return new InvoiceLineSpec(
            item.Code,
            string.IsNullOrWhiteSpace(command.Description) ? item.Name : command.Description,
            quantity,
            item.UnitPriceCents);
    }

    private static InvoiceLineSpec CustomLineSpec(AddInvoiceLineCommand command, int quantity)
    {
        if (string.IsNullOrWhiteSpace(command.Description) || command.UnitPriceCents is not { } unitPriceCents)
        {
            throw new DomainValidationException("code", "Give a price list code, or a description with a unit price.");
        }

        return new InvoiceLineSpec(null, command.Description, quantity, unitPriceCents);
    }

    private async Task<Invoice> ChangeAsync(
        Guid invoiceId,
        Caller caller,
        Func<Invoice, Caller, bool> isAllowed,
        Action<Invoice> change,
        CancellationToken cancellationToken)
    {
        var invoice = await LoadAsync(invoiceId, caller, isAllowed, cancellationToken);
        change(invoice);
        await store.SaveChangesAsync(cancellationToken);
        return invoice;
    }

    private async Task<Invoice> LoadAsync(
        Guid invoiceId,
        Caller caller,
        Func<Invoice, Caller, bool> isAllowed,
        CancellationToken cancellationToken)
    {
        var invoice = await store.Invoices.FindAsync(invoiceId, cancellationToken);
        if (invoice is null || !isAllowed(invoice, caller))
        {
            throw NotFound.Invoice(invoiceId);
        }

        return invoice;
    }
}
