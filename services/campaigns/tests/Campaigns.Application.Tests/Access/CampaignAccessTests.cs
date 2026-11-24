using Campaigns.Application.Access;
using Campaigns.Application.Directory;
using Campaigns.Application.Tests.Support;
using Campaigns.Domain;
using Campaigns.Domain.Campaigns;
using Campaigns.Domain.Tests.Support;

namespace Campaigns.Application.Tests.Access;

public sealed class CampaignAccessTests
{
    private readonly FakeDirectory _directory = new();

    private Caller Manager(Guid clinicId, bool isManager = true, bool isActive = true, string role = "vet")
    {
        var userId = Guid.NewGuid();
        _directory.Contacts[userId] = new Contact(userId, "vet@example.test", "Vet", role, clinicId, "Clinic", isManager, isActive);
        return new Caller(userId, CallerRole.Vet, clinicId);
    }

    [Fact]
    public async Task Admins_choose_any_clinic_and_must_name_one_to_create()
    {
        var access = new CampaignAccess(_directory);
        var admin = new Caller(Guid.NewGuid(), CallerRole.Admin, null);
        var clinic = Guid.NewGuid();

        (await access.ListScopeAsync(admin, null, CancellationToken.None)).ShouldBeNull();
        (await access.ListScopeAsync(admin, clinic, CancellationToken.None)).ShouldBe(clinic);
        (await access.ClinicForNewCampaignAsync(admin, clinic, CancellationToken.None)).ShouldBe(clinic);
        await Should.ThrowAsync<DomainValidationException>(() => access.ClinicForNewCampaignAsync(admin, null, CancellationToken.None));
        await access.EnsureCanManageAsync(admin, TestCampaigns.Draft(), CancellationToken.None);
    }

    [Fact]
    public async Task Demo_admins_are_held_to_the_clinic_of_their_token()
    {
        var access = new CampaignAccess(_directory);
        var clinic = Guid.NewGuid();
        var demoAdmin = new Caller(Guid.NewGuid(), CallerRole.Admin, clinic, "session-1");
        var own = Campaign.Create(clinic, TestCampaigns.Content(), Guid.NewGuid(), null, DateTimeOffset.UtcNow);

        (await access.ListScopeAsync(demoAdmin, null, CancellationToken.None)).ShouldBe(clinic);
        (await access.ListScopeAsync(demoAdmin, clinic, CancellationToken.None)).ShouldBe(clinic);
        (await access.ClinicForNewCampaignAsync(demoAdmin, null, CancellationToken.None)).ShouldBe(clinic);
        (await access.ClinicForNewCampaignAsync(demoAdmin, clinic, CancellationToken.None)).ShouldBe(clinic);
        await access.EnsureCanManageAsync(demoAdmin, own, CancellationToken.None);
        await Should.ThrowAsync<ResourceNotFoundException>(() => access.ListScopeAsync(demoAdmin, Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<ResourceNotFoundException>(() => access.ClinicForNewCampaignAsync(demoAdmin, Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<ResourceNotFoundException>(() => access.EnsureCanManageAsync(demoAdmin, TestCampaigns.Draft(), CancellationToken.None));
        await Should.ThrowAsync<AccessDeniedException>(() => access.ListScopeAsync(demoAdmin with { ClinicId = null }, null, CancellationToken.None));
        _directory.ContactLookups.ShouldBe(0);
    }

    [Fact]
    public async Task Managers_work_in_their_own_clinic_and_the_contact_is_looked_up_once()
    {
        var access = new CampaignAccess(_directory);
        var clinic = Guid.NewGuid();
        var manager = Manager(clinic);

        (await access.ListScopeAsync(manager, null, CancellationToken.None)).ShouldBe(clinic);
        (await access.ClinicForNewCampaignAsync(manager, clinic, CancellationToken.None)).ShouldBe(clinic);
        await Should.ThrowAsync<AccessDeniedException>(() => access.ListScopeAsync(manager, Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<AccessDeniedException>(() => access.ClinicForNewCampaignAsync(manager, Guid.NewGuid(), CancellationToken.None));
        await Should.ThrowAsync<ResourceNotFoundException>(() => access.EnsureCanManageAsync(manager, TestCampaigns.Draft(), CancellationToken.None));
        _directory.ContactLookups.ShouldBe(1);
    }

    [Fact]
    public async Task Other_vets_owners_and_services_are_refused()
    {
        var clinic = Guid.NewGuid();
        Caller[] refused =
        [
            Manager(clinic, isManager: false),
            Manager(clinic, isActive: false),
            Manager(clinic, role: "owner"),
            new Caller(Guid.NewGuid(), CallerRole.Vet, clinic),
            new Caller(Guid.NewGuid(), CallerRole.Owner, clinic),
            new Caller(Guid.NewGuid(), CallerRole.Service, null),
        ];

        foreach (var caller in refused)
        {
            await Should.ThrowAsync<AccessDeniedException>(() => new CampaignAccess(_directory).ListScopeAsync(caller, null, CancellationToken.None));
        }
    }
}
