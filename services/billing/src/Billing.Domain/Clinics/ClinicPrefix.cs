using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Billing.Domain.Clinics;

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
