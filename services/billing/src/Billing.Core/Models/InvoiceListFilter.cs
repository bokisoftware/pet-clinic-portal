using Billing.Core.Constants;
using Billing.Core.Entities;
using PetPortal.Primitives;

namespace Billing.Core.Models;

public sealed record InvoiceListFilter(InvoiceStatus? Status, Guid? PetId, Guid? ClinicId, int Page, int PageSize)
{
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 100;

    public static InvoiceListFilter Create(string? status, Guid? petId, Guid? clinicId, int? page, int? pageSize)
    {
        var errors = new Dictionary<string, string[]>();
        var parsedStatus = ParseStatus(status, errors);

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

    private static InvoiceStatus? ParseStatus(string? status, Dictionary<string, string[]> errors)
    {
        if (string.IsNullOrEmpty(status))
        {
            return null;
        }

        if (InvoiceStatusNames.TryParse(status, out var parsed))
        {
            return parsed;
        }

        errors["status"] = ["Status must be draft, issued, paid or void."];
        return null;
    }
}
