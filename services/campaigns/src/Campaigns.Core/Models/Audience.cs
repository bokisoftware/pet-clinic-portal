namespace Campaigns.Core.Models;

public sealed record AudienceResult(string ClinicName, IReadOnlyList<Recipient> Recipients);

public sealed record Contact(
    Guid UserId,
    string? Email,
    string DisplayName,
    string Role,
    Guid? ClinicId,
    string? ClinicName,
    bool IsManager,
    bool IsActive);

public sealed record Recipient(Guid UserId, Guid OwnerId, string Email, string DisplayName);
