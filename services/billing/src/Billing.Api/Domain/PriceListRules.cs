using System.Text.RegularExpressions;

namespace Billing.Api.Domain;

public static partial class PriceListRules
{
    public const int MaxItems = 200;
    public const int MaxNameLength = 120;
    public const long MaxUnitPriceCents = 100_000_000;

    public static void Validate(IReadOnlyList<PriceListItem> items)
    {
        var errors = new Dictionary<string, string[]>();
        if (items.Count > MaxItems)
        {
            errors["items"] = [$"A price list holds at most {MaxItems} items."];
        }

        for (var index = 0; index < items.Count; index++)
        {
            var problems = ProblemsWith(items[index]);
            if (problems.Count > 0)
            {
                errors[$"items[{index}]"] = [.. problems];
            }
        }

        var duplicateCodes = items
            .GroupBy(item => item.Code, StringComparer.Ordinal)
            .Where(group => group.Count() > 1)
            .Select(group => group.Key)
            .ToList();
        if (duplicateCodes.Count > 0)
        {
            errors["items.code"] = [$"Codes must be unique: {string.Join(", ", duplicateCodes)}."];
        }

        if (errors.Count > 0)
        {
            throw new DomainValidationException(errors);
        }
    }

    private static List<string> ProblemsWith(PriceListItem item)
    {
        var problems = new List<string>();
        if (!CodePattern().IsMatch(item.Code ?? string.Empty))
        {
            problems.Add("Code must be 1 to 32 characters of A-Z, 0-9 or underscore.");
        }

        if (string.IsNullOrWhiteSpace(item.Name) || item.Name.Length > MaxNameLength)
        {
            problems.Add($"Name must be 1 to {MaxNameLength} characters.");
        }

        if (item.UnitPriceCents is < 0 or > MaxUnitPriceCents)
        {
            problems.Add("Unit price must be zero or more.");
        }

        return problems;
    }

    [GeneratedRegex("^[A-Z0-9_]{1,32}$")]
    private static partial Regex CodePattern();
}
