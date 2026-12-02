using System.Globalization;
using System.Text.RegularExpressions;
using Billing.Core.Entities;
using PetPortal.Primitives;

namespace Billing.Core.Services;

public static partial class PriceListRules
{
    public const int MaxItems = 200;
    public const int MaxCodeLength = 32;
    public const int MaxNameLength = 120;
    public const long MaxUnitPriceCents = 100_000_000;
    public const string CodePatternText = "^[A-Z0-9_]+$";

    public static readonly string UnitPriceError = string.Create(
        CultureInfo.InvariantCulture,
        $"Unit price must be between 0 and {MaxUnitPriceCents} cents.");

    public static bool IsValidUnitPrice(long unitPriceCents) => unitPriceCents is >= 0 and <= MaxUnitPriceCents;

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
        if (!IsValidCode(item.Code))
        {
            problems.Add($"Code must be 1 to {MaxCodeLength} characters of A-Z, 0-9 or underscore.");
        }

        if (string.IsNullOrWhiteSpace(item.Name) || item.Name.Length > MaxNameLength)
        {
            problems.Add($"Name must be 1 to {MaxNameLength} characters.");
        }

        if (!IsValidUnitPrice(item.UnitPriceCents))
        {
            problems.Add(UnitPriceError);
        }

        return problems;
    }

    private static bool IsValidCode(string? code) =>
        code is { Length: > 0 and <= MaxCodeLength } && CodePattern().IsMatch(code);

    [GeneratedRegex(CodePatternText)]
    private static partial Regex CodePattern();
}
