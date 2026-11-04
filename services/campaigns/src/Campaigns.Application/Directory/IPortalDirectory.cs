using Campaigns.Domain.Campaigns;

namespace Campaigns.Application.Directory;

public interface IPortalDirectory
{
    Task<AudienceResult> ResolveAudienceAsync(Guid clinicId, AudienceFilter filter, CancellationToken cancellationToken);

    Task<Contact?> FindContactAsync(Guid userId, CancellationToken cancellationToken);
}
