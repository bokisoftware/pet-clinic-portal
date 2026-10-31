namespace Billing.IntegrationTests.Support;

public sealed record TestClinic(
    Guid ClinicId,
    Guid PetId,
    Guid OwnerUserId,
    Guid VetUserId,
    string Timezone = "Europe/Berlin",
    string PetName = "Max")
{
    public static TestClinic Create(string timezone = "Europe/Berlin") =>
        new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), timezone);
}
