namespace Campaigns.Api.Application.Directory;

public sealed record Contact(
    Guid UserId,
    string? Email,
    string DisplayName,
    string Role,
    Guid? ClinicId,
    string? ClinicName,
    bool IsManager,
    bool IsActive);
