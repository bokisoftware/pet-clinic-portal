using System.Collections.Concurrent;
using Campaigns.Api.Application.Access;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Domain;

namespace Campaigns.IntegrationTests.Support;

public sealed class FakePortalDirectory : IPortalDirectory
{
    public ConcurrentDictionary<Guid, AudienceResult> Audiences { get; } = new();

    public ConcurrentDictionary<Guid, Contact> Contacts { get; } = new();

    public ConcurrentQueue<(Guid ClinicId, AudienceFilter Filter)> AudienceRequests { get; } = new();

    public Task<AudienceResult> ResolveAudienceAsync(Guid clinicId, AudienceFilter filter, CancellationToken cancellationToken)
    {
        AudienceRequests.Enqueue((clinicId, filter));
        return Audiences.TryGetValue(clinicId, out var audience)
            ? Task.FromResult(audience)
            : throw new ResourceNotFoundException($"Clinic {clinicId} was not found.");
    }

    public Task<Contact?> FindContactAsync(Guid userId, CancellationToken cancellationToken) =>
        Task.FromResult(Contacts.GetValueOrDefault(userId));
}
