using System.Text.Json;
using Billing.Application.IntegrationEvents;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Application.Tests.Support;

internal static class TestEvents
{
    public static readonly Guid ClinicId = Guid.Parse("0c000000-0000-4000-8000-000000000001");
    public static readonly Guid PetId = Guid.Parse("0b000000-0000-4000-8000-000000000001");
    public static readonly Guid OwnerUserId = Guid.Parse("0e000000-0000-4000-8000-000000000001");
    public const string NorthPaws = "North Paws Veterinary Clinic";

    public static readonly Guid VetUserId = Guid.Parse("0e000000-0000-4000-8000-000000000002");

    public static CloudEventEnvelope Appointment(
        string status,
        Guid appointmentId,
        DateTimeOffset startsAt,
        string clinicTimezone = "Europe/Berlin",
        Guid? petId = null,
        Guid? eventId = null,
        Guid? clinicId = null,
        string? clinicName = NorthPaws)
    {
        var data = new
        {
            appointmentId,
            clinicId = clinicId ?? ClinicId,
            clinicName,
            clinicTimezone,
            petId = petId ?? PetId,
            petName = "Max",
            species = "dog",
            petBirthDate = "2019-05-14",
            ownerId = Guid.NewGuid(),
            ownerUserId = OwnerUserId,
            vetUserId = VetUserId,
            startsAt,
            endsAt = startsAt.AddMinutes(30),
            bookedAt = startsAt.AddDays(-7),
            status,
            reason = "Check-up",
            urgency = "routine",
        };
        return Envelope($"petportal.appointment.{status}.v1", appointmentId.ToString(), startsAt.AddMinutes(31), data, eventId);
    }

    public static CloudEventEnvelope Record(
        string kind,
        object recordData,
        DateTimeOffset occurredAt,
        Guid? recordId = null,
        Guid? petId = null,
        Guid? eventId = null,
        Guid? clinicId = null)
    {
        var resolvedPetId = petId ?? PetId;
        var data = new
        {
            recordId = recordId ?? Guid.NewGuid(),
            petId = resolvedPetId,
            clinicId = clinicId ?? ClinicId,
            ownerUserId = OwnerUserId,
            kind,
            occurredAt,
            data = recordData,
        };
        return Envelope(EventTypes.RecordCreated, resolvedPetId.ToString(), occurredAt, data, eventId);
    }

    public static CloudEventEnvelope RecordDeleted(Guid recordId, DateTimeOffset time) =>
        Envelope(
            EventTypes.RecordDeleted,
            PetId.ToString(),
            time,
            new { recordId, petId = PetId, clinicId = ClinicId, kind = "vaccination" });

    public static CloudEventEnvelope Vaccination(string vaccine, DateTimeOffset occurredAt, Guid? recordId = null) =>
        Record("vaccination", new { vaccine }, occurredAt, recordId);

    public static CloudEventEnvelope Visit(DateTimeOffset occurredAt, params string[] medications) =>
        Record(
            "visit",
            new { diagnosis = "Otitis", medications = medications.Select(name => new { name, dosage = "daily" }).ToArray() },
            occurredAt);

    public static CloudEventEnvelope Envelope(string type, string subject, DateTimeOffset time, object data, Guid? eventId = null)
    {
        var json = JsonSerializer.SerializeToUtf8Bytes(
            new
            {
                specversion = "1.0",
                id = eventId ?? Guid.NewGuid(),
                source = "/petportal/api",
                type,
                time,
                subject,
                datacontenttype = "application/json",
                data,
            },
            EventJson.Options);
        return CloudEventParser.ParseEnvelope(json);
    }
}
