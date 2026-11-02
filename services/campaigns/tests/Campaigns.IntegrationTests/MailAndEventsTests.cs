using System.Net;
using Campaigns.Api.Application.Events;
using Campaigns.IntegrationTests.Support;

namespace Campaigns.IntegrationTests;

[Collection(CampaignsServiceGroup.Name)]
public sealed class MailAndEventsTests(CampaignsServiceFixture fixture)
{
    private readonly CampaignsClient _client = new(fixture.Factory.CreateClient());

    [Fact]
    public async Task Confirmed_appointments_issued_invoices_and_reminders_send_transactional_mail_once()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 1);
        var owner = clinic.Owners[0];
        var appointmentId = Guid.NewGuid();
        var startsAt = new DateTimeOffset(2026, 12, 3, 9, 0, 0, TimeSpan.Zero);
        object Appointment(string petName) => new
        {
            appointmentId,
            clinicId = clinic.ClinicId,
            clinicName = clinic.Name,
            clinicTimezone = "Europe/Berlin",
            petId = Guid.NewGuid(),
            petName,
            ownerUserId = owner.UserId,
            startsAt,
            status = "confirmed",
        };

        var confirmed = await fixture.Events.PublishAsync(EventTopics.Appointments, EventTypes.AppointmentConfirmed, appointmentId.ToString(), DateTimeOffset.UtcNow, Appointment("Max"));
        var mail = await fixture.Inbox.WaitForAsync(owner.Email, "Appointment confirmed: Max, Thu 3 Dec at 10:00");
        mail.GetProperty("From").GetProperty("Name").GetString().ShouldBe(clinic.Name);
        var html = (await fixture.Inbox.MessageAsync(mail.GetProperty("ID").GetString()!)).GetProperty("HTML").GetString()!;
        html.ShouldNotContain("/api/campaigns/t/");
        html.ShouldNotContain("Unsubscribe");

        await fixture.Events.PublishAsync(EventTopics.Appointments, EventTypes.AppointmentConfirmed, appointmentId.ToString(), DateTimeOffset.UtcNow, Appointment("Max"), confirmed);
        await fixture.Events.PublishAsync(EventTopics.Appointments, EventTypes.AppointmentConfirmed, appointmentId.ToString(), DateTimeOffset.UtcNow.AddDays(-30), Appointment("Stale"));
        await fixture.Events.PublishAsync(EventTopics.Appointments, "petportal.appointment.completed.v1", appointmentId.ToString(), DateTimeOffset.UtcNow, Appointment("Completed"));
        await fixture.Events.RawAsync(EventTopics.Appointments, appointmentId.ToString(), "not a cloud event");
        await fixture.Events.PublishAsync(EventTopics.Appointments, EventTypes.AppointmentConfirmed, appointmentId.ToString(), DateTimeOffset.UtcNow, Appointment("Marker"));
        await fixture.Inbox.WaitForAsync(owner.Email, "Appointment confirmed: Marker");
        (await fixture.Inbox.CountAsync(owner.Email, "Appointment confirmed: Max")).ShouldBe(1);
        (await fixture.Inbox.CountAsync(owner.Email, "Stale")).ShouldBe(0);
        (await fixture.Inbox.CountAsync(owner.Email, "Completed")).ShouldBe(0);

        await fixture.Events.PublishAsync(EventTopics.Billing, EventTypes.InvoiceIssued, Guid.NewGuid().ToString(), DateTimeOffset.UtcNow, new
        {
            invoiceId = Guid.NewGuid(),
            invoiceNumber = "NP-2026-000123",
            appointmentId,
            clinicId = clinic.ClinicId,
            petId = Guid.NewGuid(),
            ownerUserId = owner.UserId,
            status = "issued",
            totalCents = 6050,
            currency = "EUR",
            issuedAt = DateTimeOffset.UtcNow,
        });
        await fixture.Inbox.WaitForAsync(owner.Email, "Invoice NP-2026-000123: 60.50 EUR");

        await fixture.Events.PublishAsync(EventTopics.Notifications, EventTypes.AppointmentReminder, appointmentId.ToString(), DateTimeOffset.UtcNow, Appointment("Biscuit"));
        await fixture.Inbox.WaitForAsync(owner.Email, "Reminder: Biscuit, Thu 3 Dec at 10:00");
    }

    [Fact]
    public async Task Users_without_an_email_get_no_transactional_mail_and_reads_of_unknown_deliveries_are_ignored()
    {
        var clinic = TestClinic.Create(fixture.Directory, owners: 1);
        var silent = clinic.AddContact(fixture.Directory, null, "Silent Owner", "owner", isManager: false);
        var subject = Guid.NewGuid().ToString();

        await fixture.Events.PublishAsync(EventTopics.Notifications, EventTypes.AppointmentReminder, subject, DateTimeOffset.UtcNow, new
        {
            appointmentId = Guid.NewGuid(),
            clinicId = clinic.ClinicId,
            clinicName = clinic.Name,
            clinicTimezone = "Europe/Berlin",
            petId = Guid.NewGuid(),
            petName = "Silent",
            ownerUserId = silent.UserId,
            startsAt = DateTimeOffset.UtcNow.AddDays(1),
        });
        await fixture.Events.PublishAsync(EventTopics.Notifications, EventTypes.NotificationRead, subject, DateTimeOffset.UtcNow, new
        {
            notificationId = Guid.NewGuid(),
            userId = silent.UserId,
            deliveryId = Guid.NewGuid(),
            at = DateTimeOffset.UtcNow,
        });
        await fixture.Events.PublishAsync(EventTopics.Notifications, EventTypes.AppointmentReminder, subject, DateTimeOffset.UtcNow, new
        {
            appointmentId = Guid.NewGuid(),
            clinicId = clinic.ClinicId,
            clinicName = clinic.Name,
            clinicTimezone = "Europe/Berlin",
            petId = Guid.NewGuid(),
            petName = "Loud",
            ownerUserId = clinic.Owners[0].UserId,
            startsAt = DateTimeOffset.UtcNow.AddDays(1),
        });

        await fixture.Inbox.WaitForAsync(clinic.Owners[0].Email, "Reminder: Loud");
        (await _client.JsonAsync(HttpMethod.Get, "/api/campaigns/v1/mailbox", TestTokens.Create(silent.UserId, "owner", clinic.ClinicId)))
            .GetProperty("items").GetArrayLength().ShouldBe(0);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/campaigns/v1/mailbox/abc", TestTokens.Create(silent.UserId, "owner", clinic.ClinicId)))
            .ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/campaigns/v1/mailbox/bad%20id", clinic.OwnerToken())).ShouldBe(HttpStatusCode.NotFound);
        (await _client.JsonAsync(HttpMethod.Get, "/api/campaigns/v1/mailbox", TestTokens.Create(Guid.NewGuid(), "owner", clinic.ClinicId)))
            .GetProperty("items").GetArrayLength().ShouldBe(0);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/campaigns/v1/mailbox", TestTokens.Create(Guid.NewGuid(), "service", null)))
            .ShouldBe(HttpStatusCode.Forbidden);
    }
}
