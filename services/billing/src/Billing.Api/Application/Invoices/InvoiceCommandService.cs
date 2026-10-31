using System.Globalization;
using Billing.Api.Application.Access;
using Billing.Api.Application.Persistence;
using Billing.Api.Domain;

namespace Billing.Api.Application.Invoices;

public sealed class InvoiceCommandService(IBillingStore store, TimeProvider timeProvider)
{
    public Task<Invoice> IssueAsync(Guid invoiceId, Caller caller, CancellationToken cancellationToken) =>
        ChangeAsManagerAsync(invoiceId, caller, invoice => invoice.Issue(timeProvider.GetUtcNow()), cancellationToken);

    public Task<Invoice> VoidAsync(Guid invoiceId, Caller caller, CancellationToken cancellationToken) =>
        ChangeAsManagerAsync(invoiceId, caller, invoice => invoice.Void(timeProvider.GetUtcNow()), cancellationToken);

    public Task<Invoice> RemoveLineAsync(Guid invoiceId, Guid lineId, Caller caller, CancellationToken cancellationToken) =>
        ChangeAsManagerAsync(invoiceId, caller, invoice => invoice.RemoveLine(lineId), cancellationToken);

    public async Task<Invoice> AddLineAsync(
        Guid invoiceId,
        AddInvoiceLineCommand command,
        Caller caller,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);
        var invoice = await LoadAsync(invoiceId, caller, InvoiceVisibility.CanManage, cancellationToken);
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

        var invoice = await LoadAsync(invoiceId, caller, InvoiceVisibility.CanPay, cancellationToken);
        var paidAt = timeProvider.GetUtcNow();
        invoice.Pay(method, MockPaymentReference(paidAt), paidAt);
        await store.SaveChangesAsync(cancellationToken);
        return invoice;
    }

    private static string MockPaymentReference(DateTimeOffset paidAt) =>
        string.Create(
            CultureInfo.InvariantCulture,
            $"MOCK-{paidAt:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}");

    private async Task<InvoiceLineSpec> BuildLineSpecAsync(
        Invoice invoice,
        AddInvoiceLineCommand command,
        CancellationToken cancellationToken)
    {
        var quantity = command.Quantity ?? 1;
        if (!string.IsNullOrWhiteSpace(command.Code))
        {
            var priceList = await store.PriceLists.FindByClinicAsync(invoice.ClinicId, cancellationToken);
            var item = priceList?.FindItem(command.Code)
                ?? throw new DomainValidationException("code", $"The clinic price list has no code '{command.Code}'.");
            return new InvoiceLineSpec(
                item.Code,
                string.IsNullOrWhiteSpace(command.Description) ? item.Name : command.Description,
                quantity,
                item.UnitPriceCents);
        }

        if (string.IsNullOrWhiteSpace(command.Description) || command.UnitPriceCents is null)
        {
            throw new DomainValidationException(
                "code",
                "Give a price list code, or a description with a unit price.");
        }

        return new InvoiceLineSpec(null, command.Description, quantity, command.UnitPriceCents.Value);
    }

    private async Task<Invoice> ChangeAsManagerAsync(
        Guid invoiceId,
        Caller caller,
        Action<Invoice> change,
        CancellationToken cancellationToken)
    {
        var invoice = await LoadAsync(invoiceId, caller, InvoiceVisibility.CanManage, cancellationToken);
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
            throw new ResourceNotFoundException($"Invoice {invoiceId} was not found.");
        }

        return invoice;
    }
}
