using Campaigns.Application.Directory;
using Campaigns.Domain;
using Campaigns.Domain.Campaigns;

namespace Campaigns.Application.Access;

public sealed class CampaignAccess(IPortalDirectory directory)
{
    private const string NoCampaigns = "Campaigns are for administrators and clinic managers.";

    private readonly Dictionary<Guid, Contact?> _contacts = [];

    public async Task<Guid?> ListScopeAsync(Caller caller, Guid? requestedClinicId, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(caller);
        if (caller.Role == CallerRole.Admin)
        {
            return caller.DemoSession is null ? requestedClinicId : DemoClinic(caller, requestedClinicId);
        }

        var clinicId = await ManagedClinicAsync(caller, cancellationToken);
        if (requestedClinicId is { } requested && requested != clinicId)
        {
            throw new AccessDeniedException("Managers see the campaigns of their own clinic only.");
        }

        return clinicId;
    }

    public async Task<Guid> ClinicForNewCampaignAsync(Caller caller, Guid? requestedClinicId, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(caller);
        if (caller.Role == CallerRole.Admin)
        {
            return caller.DemoSession is null
                ? requestedClinicId ?? throw new DomainValidationException("clinicId", "Administrators choose the clinic.")
                : DemoClinic(caller, requestedClinicId);
        }

        var clinicId = await ManagedClinicAsync(caller, cancellationToken);
        if (requestedClinicId is { } requested && requested != clinicId)
        {
            throw new AccessDeniedException("Managers run campaigns for their own clinic only.");
        }

        return clinicId;
    }

    public async Task EnsureCanManageAsync(Caller caller, Campaign campaign, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(caller);
        ArgumentNullException.ThrowIfNull(campaign);
        if (caller.Role == CallerRole.Admin)
        {
            if (caller.DemoSession is not null && campaign.ClinicId != DemoClinic(caller, null))
            {
                throw new ResourceNotFoundException($"Campaign {campaign.Id} was not found.");
            }

            return;
        }

        if (await ManagedClinicAsync(caller, cancellationToken) != campaign.ClinicId)
        {
            throw new ResourceNotFoundException($"Campaign {campaign.Id} was not found.");
        }
    }

    public async Task<Contact?> ContactAsync(Guid userId, CancellationToken cancellationToken)
    {
        if (!_contacts.TryGetValue(userId, out var contact))
        {
            contact = await directory.FindContactAsync(userId, cancellationToken);
            _contacts[userId] = contact;
        }

        return contact;
    }

    private static Guid DemoClinic(Caller caller, Guid? requestedClinicId)
    {
        var clinicId = caller.ClinicId ?? throw new AccessDeniedException(NoCampaigns);
        if (requestedClinicId is { } requested && requested != clinicId)
        {
            throw new ResourceNotFoundException($"Clinic {requested} was not found.");
        }

        return clinicId;
    }

    private async Task<Guid> ManagedClinicAsync(Caller caller, CancellationToken cancellationToken)
    {
        if (caller.Role != CallerRole.Vet || caller.ClinicId is not { } clinicId)
        {
            throw new AccessDeniedException(NoCampaigns);
        }

        var contact = await ContactAsync(caller.UserId, cancellationToken);
        var manages = contact is { IsManager: true, IsActive: true }
            && string.Equals(contact.Role, "vet", StringComparison.Ordinal)
            && contact.ClinicId == clinicId;
        return manages ? clinicId : throw new AccessDeniedException(NoCampaigns);
    }
}
