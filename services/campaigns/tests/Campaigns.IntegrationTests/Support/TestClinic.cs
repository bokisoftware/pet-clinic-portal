using Campaigns.Api.Application.Directory;

namespace Campaigns.IntegrationTests.Support;

public sealed class TestClinic
{
    private TestClinic(Guid clinicId, string name)
    {
        ClinicId = clinicId;
        Name = name;
    }

    public Guid ClinicId { get; }

    public string Name { get; }

    public Contact Manager { get; private set; } = null!;

    public Contact Vet { get; private set; } = null!;

    public List<Recipient> Owners { get; } = [];

    public static TestClinic Create(FakePortalDirectory directory, int owners = 2, string name = "North Paws Veterinary Clinic")
    {
        var clinic = new TestClinic(Guid.NewGuid(), name);
        var tag = Guid.NewGuid().ToString("N")[..10];
        clinic.Manager = clinic.AddContact(directory, $"manager-{tag}@example.test", "Dr. Maya Lindqvist", "vet", isManager: true);
        clinic.Vet = clinic.AddContact(directory, $"vet-{tag}@example.test", "Dr. Ben Carter", "vet", isManager: false);
        for (var index = 0; index < owners; index++)
        {
            var contact = clinic.AddContact(directory, $"owner{index}-{tag}@example.test", $"Owner {index} {tag}", "owner", isManager: false);
            clinic.Owners.Add(new Recipient(contact.UserId, Guid.NewGuid(), contact.Email!, contact.DisplayName));
        }

        clinic.Publish(directory);
        return clinic;
    }

    public void Publish(FakePortalDirectory directory) =>
        directory.Audiences[ClinicId] = new AudienceResult(Name, [.. Owners]);

    public string ManagerToken(string? demo = null) => TestTokens.Create(Manager.UserId, "vet", ClinicId, demo);

    public string VetToken() => TestTokens.Create(Vet.UserId, "vet", ClinicId);

    public string OwnerToken(int index = 0) => TestTokens.Create(Owners[index].UserId, "owner", ClinicId);

    public Contact AddContact(FakePortalDirectory directory, string? email, string displayName, string role, bool isManager)
    {
        var contact = new Contact(Guid.NewGuid(), email, displayName, role, ClinicId, Name, isManager, true);
        directory.Contacts[contact.UserId] = contact;
        return contact;
    }
}
