using Billing.Application.IntegrationEvents;

namespace Billing.Api.IntegrationTests.Support;

public static class BillingEvents
{
    public static Task<Guid> AppointmentAsync(
        this CloudEventProducer events,
        TestClinic clinic,
        string status,
        Guid appointmentId,
        DateTimeOffset startsAt,
        Guid? eventId = null,
        string? traceparent = null) =>
        events.PublishAsync(
            EventTopics.Appointments,
            $"petportal.appointment.{status}.v1",
            appointmentId.ToString(),
            startsAt.AddMinutes(31),
            new
            {
                appointmentId,
                clinicId = clinic.ClinicId,
                clinicName = clinic.ClinicName,
                clinicTimezone = clinic.Timezone,
                petId = clinic.PetId,
                petName = clinic.PetName,
                species = "dog",
                petBirthDate = (string?)null,
                ownerId = Guid.NewGuid(),
                ownerUserId = clinic.OwnerUserId,
                vetUserId = clinic.VetUserId,
                startsAt,
                endsAt = startsAt.AddMinutes(30),
                bookedAt = startsAt.AddDays(-3),
                status,
                reason = "Check-up",
                urgency = (string?)null,
            },
            eventId,
            traceparent);

    public static Task<Guid> RecordAsync(this CloudEventProducer events, TestClinic clinic, string kind, object recordData, DateTimeOffset occurredAt, Guid? eventId = null) =>
        events.PublishAsync(
            EventTopics.Records,
            EventTypes.RecordCreated,
            clinic.PetId.ToString(),
            occurredAt,
            new
            {
                recordId = Guid.NewGuid(),
                petId = clinic.PetId,
                clinicId = clinic.ClinicId,
                ownerUserId = clinic.OwnerUserId,
                kind,
                occurredAt,
                data = recordData,
            },
            eventId);
}
