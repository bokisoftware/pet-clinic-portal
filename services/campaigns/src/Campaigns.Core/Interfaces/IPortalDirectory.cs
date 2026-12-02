using Campaigns.Core.Entities;
using Campaigns.Core.Models;

namespace Campaigns.Core.Interfaces;

public interface IPortalDirectory
{
    Task<AudienceResult> ResolveAudienceAsync(Guid clinicId, AudienceFilter filter, CancellationToken cancellationToken);

    Task<Contact?> FindContactAsync(Guid userId, CancellationToken cancellationToken);
}
