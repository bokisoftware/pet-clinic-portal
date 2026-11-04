namespace Billing.Api.IntegrationTests.Support;

public sealed record TestClinic(
    Guid ClinicId,
    Guid PetId,
    Guid OwnerUserId,
    Guid VetUserId,
    string Timezone = "Europe/Berlin",
    string? ClinicName = "North Paws Veterinary Clinic",
    string PetName = "Max")
{
    public static TestClinic Create(string timezone = "Europe/Berlin", string? clinicName = "North Paws Veterinary Clinic") =>
        new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), timezone, clinicName);
}
