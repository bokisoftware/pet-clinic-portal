using System.Text;
using System.Text.Json;
using Billing.Application.IntegrationEvents;
using Confluent.Kafka;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace Billing.Api.IntegrationTests.Support;

public sealed class EventProducer(string bootstrapServers) : IDisposable
{
    private readonly IProducer<string, string> _producer =
        new ProducerBuilder<string, string>(new ProducerConfig { BootstrapServers = bootstrapServers, Acks = Acks.All }).Build();

    public async Task<Guid> PublishAsync(
        string topic,
        string type,
        string subject,
        DateTimeOffset time,
        object data,
        Guid? eventId = null,
        string? traceparent = null)
    {
        var id = eventId ?? Guid.NewGuid();
        var envelope = new
        {
            specversion = "1.0",
            id,
            source = "/petportal/api",
            type,
            time,
            subject,
            datacontenttype = "application/json",
            data,
        };
        await _producer.ProduceAsync(topic, new Message<string, string>
        {
            Key = subject,
            Value = JsonSerializer.Serialize(envelope, EventJson.Options),
            Headers = traceparent is null ? [] : [new Header("traceparent", Encoding.UTF8.GetBytes(traceparent))],
        });
        return id;
    }

    public Task<Guid> AppointmentAsync(
        TestClinic clinic,
        string status,
        Guid appointmentId,
        DateTimeOffset startsAt,
        Guid? eventId = null,
        string? traceparent = null) =>
        PublishAsync(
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

    public Task<Guid> RecordAsync(TestClinic clinic, string kind, object recordData, DateTimeOffset occurredAt, Guid? eventId = null) =>
        PublishAsync(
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

    public void Dispose()
    {
        _producer.Flush(TimeSpan.FromSeconds(5));
        _producer.Dispose();
    }
}
