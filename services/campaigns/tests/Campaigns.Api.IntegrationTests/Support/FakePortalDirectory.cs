using System.Collections.Concurrent;
using Campaigns.Core.Entities;
using Campaigns.Core.Interfaces;
using Campaigns.Core.Models;
using PetPortal.Primitives;

namespace Campaigns.Api.IntegrationTests.Support;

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
