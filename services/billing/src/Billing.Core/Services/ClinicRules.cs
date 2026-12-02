using System.Collections.Concurrent;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Billing.Core.Services;

public static class ClinicName
{
    public const int MaxLength = 200;

    public static string? Normalize(string? clinicName)
    {
        var trimmed = clinicName?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return trimmed.Length > MaxLength ? trimmed[..MaxLength] : trimmed;
    }
}

public static class ClinicCurrency
{
    public const string UnitedStatesDollar = "USD";
    public const string Euro = "EUR";
    public const int CodeLength = 3;

    public static readonly IReadOnlyList<string> Supported =
    [
        "EUR", "USD", "GBP", "CHF", "RSD", "PLN", "CZK", "HUF", "RON", "BGN", "SEK", "NOK", "DKK", "CAD", "AUD",
    ];

    public static bool IsSupported(string? code) => code is not null && Supported.Contains(code);

    public static string FromTimezone(string? clinicTimezone) =>
        clinicTimezone is not null && clinicTimezone.StartsWith("America/", StringComparison.Ordinal)
            ? UnitedStatesDollar
            : Euro;
}

public static class ClinicTimeZone
{
    public const int MaxIdLength = 64;

    private static readonly ConcurrentDictionary<string, TimeZoneInfo?> Zones = new(StringComparer.Ordinal);

    public static string? Normalize(string? timezoneId)
    {
        var trimmed = timezoneId?.Trim();
        return Find(trimmed) is null ? null : trimmed;
    }

    public static TimeZoneInfo Resolve(string? timezoneId) => Find(timezoneId) ?? TimeZoneInfo.Utc;

    public static DateOnly LocalDate(DateTimeOffset moment, string? timezoneId) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(moment, Resolve(timezoneId)).DateTime);

    public static DateTimeOffset StartOfDay(DateOnly day, string? timezoneId)
    {
        var zone = Resolve(timezoneId);
        var localStart = day.ToDateTime(TimeOnly.MinValue, DateTimeKind.Unspecified);
        while (zone.IsInvalidTime(localStart))
        {
            localStart = localStart.AddMinutes(30);
        }

        return new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(localStart, zone), TimeSpan.Zero);
    }

    private static TimeZoneInfo? Find(string? timezoneId)
    {
        if (string.IsNullOrWhiteSpace(timezoneId))
        {
            return null;
        }

        return Zones.GetOrAdd(timezoneId, static id =>
            TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone) ? zone : null);
    }
}

public static class ClinicPrefix
{
    public const int MaxInitials = 3;

    private const int AlphabetLength = 26;

    private static readonly HashSet<string> GenericWords = new(StringComparer.OrdinalIgnoreCase)
    {
        "the",
        "and",
        "of",
        "animal",
        "veterinary",
        "clinic",
        "hospital",
        "vets",
        "vet",
        "practice",
    };

    public static string For(Guid clinicId, string? clinicName) =>
        FromClinicName(clinicName) ?? FromClinicId(clinicId);

    public static string FromClinicId(Guid clinicId)
    {
        var hash = SHA256.HashData(clinicId.ToByteArray(bigEndian: true));
        return string.Create(2, hash, static (letters, bytes) =>
        {
            letters[0] = (char)('A' + (bytes[0] % AlphabetLength));
            letters[1] = (char)('A' + (bytes[1] % AlphabetLength));
        });
    }

    public static string? FromClinicName(string? clinicName)
    {
        var words = WordsOf(clinicName);
        var significant = words.Where(word => !GenericWords.Contains(word)).ToList();
        var chosen = significant.Count > 0 ? significant : words;
        return chosen.Count switch
        {
            0 => null,
            1 when chosen[0].Length >= 2 => chosen[0][..2],
            1 => words.Count >= 2 ? Initials(words) : null,
            _ => Initials(chosen),
        };
    }

    private static string Initials(List<string> words) =>
        string.Concat(words.Take(MaxInitials).Select(word => word[0]));

    private static List<string> WordsOf(string? clinicName)
    {
        if (string.IsNullOrWhiteSpace(clinicName))
        {
            return [];
        }

        var words = new List<string>();
        var current = new StringBuilder();
        foreach (var character in clinicName.Normalize(NormalizationForm.FormD))
        {
            if (char.GetUnicodeCategory(character) == UnicodeCategory.NonSpacingMark || character == '\'')
            {
                continue;
            }

            if (char.IsAsciiLetterOrDigit(character))
            {
                current.Append(char.ToUpperInvariant(character));
            }
            else if (current.Length > 0)
            {
                words.Add(current.ToString());
                current.Clear();
            }
        }

        if (current.Length > 0)
        {
            words.Add(current.ToString());
        }

        return words;
    }
}
