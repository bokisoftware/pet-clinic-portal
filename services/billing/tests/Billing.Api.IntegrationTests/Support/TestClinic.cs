namespace Billing.Api.IntegrationTests.Support;

public sealed record TestClinic(
    Guid ClinicId,
    Guid PetId,
    Guid OwnerUserId,
    Guid VetUserId,
    string Timezone = "Europe/Berlin",
    string? ClinicName = "Northpaw",
    string PetName = "Max")
{
    public static TestClinic Create(string timezone = "Europe/Berlin", string? clinicName = "Northpaw") =>
        new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), timezone, clinicName);
}
