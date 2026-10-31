using Billing.Api.Domain;

namespace Billing.Api.Application.Invoices;

public sealed record InvoiceListFilter(InvoiceStatus? Status, Guid? PetId, Guid? ClinicId, int Page, int PageSize)
{
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 100;

    public static InvoiceListFilter Create(string? status, Guid? petId, Guid? clinicId, int? page, int? pageSize)
    {
        var errors = new Dictionary<string, string[]>();
        InvoiceStatus? parsedStatus = null;
        if (!string.IsNullOrEmpty(status))
        {
            if (InvoiceStatusNames.TryParse(status, out var value))
            {
                parsedStatus = value;
            }
            else
            {
                errors["status"] = ["Status must be draft, issued, paid or void."];
            }
        }

        if (page is < 1)
        {
            errors["page"] = ["Page must be 1 or more."];
        }

        if (pageSize is < 1 or > MaxPageSize)
        {
            errors["pageSize"] = [$"Page size must be between 1 and {MaxPageSize}."];
        }

        if (errors.Count > 0)
        {
            throw new DomainValidationException(errors);
        }

        return new InvoiceListFilter(parsedStatus, petId, clinicId, page ?? 1, pageSize ?? DefaultPageSize);
    }
}
