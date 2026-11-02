namespace Campaigns.Api.Application.Directory;

public sealed record Recipient(Guid UserId, Guid OwnerId, string Email, string DisplayName);
