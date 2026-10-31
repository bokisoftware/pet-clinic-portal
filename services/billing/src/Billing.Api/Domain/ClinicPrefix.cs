using System.Security.Cryptography;

namespace Billing.Api.Domain;

public static class ClinicPrefix
{
    private const int AlphabetLength = 26;

    public static string FromClinicId(Guid clinicId)
    {
        var hash = SHA256.HashData(clinicId.ToByteArray(bigEndian: true));
        return string.Create(2, hash, static (letters, bytes) =>
        {
            letters[0] = (char)('A' + (bytes[0] % AlphabetLength));
            letters[1] = (char)('A' + (bytes[1] % AlphabetLength));
        });
    }
}
