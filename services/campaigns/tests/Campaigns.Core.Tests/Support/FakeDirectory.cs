using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;

namespace Campaigns.Core.Tests.Support;

internal sealed class FakeDirectory : IPortalDirectory
{
    public Dictionary<Guid, Contact> Contacts { get; } = [];

    public int ContactLookups { get; private set; }

    public Task<AudienceResult> ResolveAudienceAsync(Guid clinicId, AudienceFilter filter, CancellationToken cancellationToken) =>
        Task.FromResult(new AudienceResult("Test Clinic", []));

    public Task<Contact?> FindContactAsync(Guid userId, CancellationToken cancellationToken)
    {
        ContactLookups++;
        return Task.FromResult(Contacts.GetValueOrDefault(userId));
    }
}
