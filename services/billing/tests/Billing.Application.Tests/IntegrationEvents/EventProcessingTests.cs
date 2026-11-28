using Billing.Application.IntegrationEvents;
using Billing.Application.Tests.Support;
using Billing.Contracts.Invoices.Events;
using Billing.Domain.Clinics;
using Billing.Domain.Invoices;
using Billing.Domain.PriceLists;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Application.Tests.IntegrationEvents;

public sealed class EventProcessingTests
{
    private static readonly DateTimeOffset VisitStart = new(2026, 10, 17, 8, 0, 0, TimeSpan.Zero);

    private readonly BillingHarness _harness = new();

    private InMemoryBillingStore Store => _harness.Store;

    [Fact]
    public async Task Completed_appointment_creates_a_draft_with_a_consult_line()
    {
        var appointmentId = Guid.NewGuid();

        await _harness.ProcessAsync(TestEvents.Appointment("completed", appointmentId, VisitStart));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Status.ShouldBe(InvoiceStatus.Draft);
        invoice.AppointmentId.ShouldBe(appointmentId);
        invoice.PetName.ShouldBe("Max");
        invoice.Currency.ShouldBe("EUR");
        invoice.Number.ShouldBe("NP-2026-000001");
        invoice.ClinicName.ShouldBe(TestEvents.NorthPaws);
        invoice.AppointmentEndsAt.ShouldBe(VisitStart.AddMinutes(30));
        invoice.Lines.ShouldHaveSingleItem().Code.ShouldBe(PriceCodes.Consult);
        invoice.TotalCents.ShouldBe(4500);
        Store.OutboxRows.ShouldBeEmpty();
    }

    [Fact]
    public async Task Records_that_arrive_first_are_added_when_the_appointment_completes()
    {
        await _harness.ProcessAsync(
            TestEvents.Vaccination("Rabies", VisitStart.AddMinutes(10)),
            TestEvents.Visit(VisitStart.AddMinutes(20), "Otic drops", "Painkiller"),
            TestEvents.Vaccination("Lepto", VisitStart.AddDays(-1)),
            TestEvents.Record("weight", new { kg = 31.2 }, VisitStart),
            TestEvents.Record("note", new { text = "Calm" }, VisitStart),
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Lines.Select(line => (line.Code, line.Description)).ShouldBe(
        [
            (PriceCodes.Consult, "Consultation"),
            (PriceCodes.Vaccine, "Rabies"),
            (PriceCodes.Medication, "Otic drops"),
            (PriceCodes.Medication, "Painkiller"),
        ]);
        invoice.TotalCents.ShouldBe(4500 + 3500 + 1500 + 1500);
        Store.RecordRows.Count(record => record.IsAttached).ShouldBe(3);
        Store.RecordRows.Single(record => record.Description == "Lepto").IsAttached.ShouldBeFalse();
    }

    [Fact]
    public async Task Records_that_arrive_later_are_appended_to_the_draft()
    {
        await _harness.ProcessAsync(
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Record("medication", new { name = "Antibiotic", dosage = "1 tablet" }, VisitStart.AddHours(3)));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Lines.Select(line => line.Description).ShouldBe(["Consultation", "Antibiotic"]);
        invoice.TotalCents.ShouldBe(6000);
    }

    [Fact]
    public async Task A_deleted_record_leaves_the_draft_but_stays_on_an_issued_invoice()
    {
        var rabies = Guid.NewGuid();
        var lepto = Guid.NewGuid();
        await _harness.ProcessAsync(
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Vaccination("Rabies", VisitStart.AddMinutes(10), rabies),
            TestEvents.Vaccination("Lepto", VisitStart.AddMinutes(11), lepto),
            TestEvents.RecordDeleted(rabies, VisitStart.AddMinutes(30)));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Lines.Select(line => line.Description).ShouldBe(["Consultation", "Lepto"]);
        invoice.TotalCents.ShouldBe(4500 + 3500);
        Store.RecordRows.ShouldHaveSingleItem().RecordId.ShouldBe(lepto);

        invoice.Issue(VisitStart.AddDays(1));
        await _harness.ProcessAsync(TestEvents.RecordDeleted(lepto, VisitStart.AddDays(1).AddMinutes(5)));

        invoice.Lines.Count.ShouldBe(2);
        Store.RecordRows.ShouldHaveSingleItem();
    }

    [Fact]
    public async Task Records_for_another_day_or_pet_are_not_appended()
    {
        await _harness.ProcessAsync(
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Vaccination("Rabies", VisitStart.AddDays(1)),
            TestEvents.Record("vaccination", new { vaccine = "Rabies" }, VisitStart, petId: Guid.NewGuid()));

        Store.InvoiceRows.ShouldHaveSingleItem().Lines.Count.ShouldBe(1);
        Store.RecordRows.Count.ShouldBe(2);
    }

    [Fact]
    public async Task Records_of_the_same_pet_at_another_clinic_stay_off_this_clinic_invoices()
    {
        var otherClinicId = Guid.NewGuid();
        await _harness.ProcessAsync(
            TestEvents.Record("vaccination", new { vaccine = "Rabies" }, VisitStart, clinicId: otherClinicId),
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Record("medication", new { name = "Antibiotic" }, VisitStart.AddHours(1), clinicId: otherClinicId));
        Store.InvoiceRows[0].Issue(VisitStart.AddDays(1));
        await _harness.ProcessAsync(
            TestEvents.Record("medication", new { name = "Drops" }, VisitStart.AddHours(2), clinicId: otherClinicId));

        Store.InvoiceRows.ShouldHaveSingleItem().Lines.ShouldHaveSingleItem().Code.ShouldBe(PriceCodes.Consult);
        Store.RecordRows.Count.ShouldBe(3);
        Store.RecordRows.ShouldAllBe(record => !record.IsAttached);
    }

    [Fact]
    public async Task Records_that_arrive_after_the_invoice_was_issued_go_on_a_follow_up_draft()
    {
        await _harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        var original = Store.InvoiceRows[0];
        original.Issue(VisitStart.AddDays(1));

        await _harness.ProcessAsync(
            TestEvents.Vaccination("Rabies", VisitStart),
            TestEvents.Visit(VisitStart.AddMinutes(40), "Drops"));

        original.Lines.Count.ShouldBe(1);
        Store.InvoiceRows.Count.ShouldBe(2);
        var followUp = Store.InvoiceRows[1];
        followUp.FollowUpOfInvoiceId.ShouldBe(original.Id);
        followUp.Status.ShouldBe(InvoiceStatus.Draft);
        followUp.Number.ShouldBe("NP-2026-000002");
        followUp.AppointmentId.ShouldBe(original.AppointmentId);
        followUp.Lines.Select(line => line.Description).ShouldBe(["Rabies", "Drops"]);
        followUp.TotalCents.ShouldBe(3500 + 1500);
        Store.RecordRows.ShouldAllBe(record => record.InvoiceId == followUp.Id);
    }

    [Fact]
    public async Task Records_for_a_voided_day_or_a_day_without_invoice_wait_unattached()
    {
        await _harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        Store.InvoiceRows[0].Void(VisitStart.AddDays(1));

        await _harness.ProcessAsync(
            TestEvents.Vaccination("Rabies", VisitStart),
            TestEvents.Vaccination("Lepto", VisitStart.AddDays(3)));

        Store.InvoiceRows.ShouldHaveSingleItem();
        Store.RecordRows.ShouldAllBe(record => !record.IsAttached);
    }

    [Fact]
    public async Task A_follow_up_of_a_paid_invoice_keeps_the_original_appointment_free_for_completion_retries()
    {
        var appointmentId = Guid.NewGuid();
        await _harness.ProcessAsync(TestEvents.Appointment("completed", appointmentId, VisitStart));
        Store.InvoiceRows[0].Issue(VisitStart.AddDays(1));
        Store.InvoiceRows[0].Pay(PaymentMethods.Card, "MOCK-1", VisitStart.AddDays(2));
        await _harness.ProcessAsync(
            TestEvents.Vaccination("Rabies", VisitStart),
            TestEvents.Appointment("completed", appointmentId, VisitStart));

        Store.InvoiceRows.Count.ShouldBe(2);
        Store.InvoiceRows.Count(invoice => invoice.IsFollowUp).ShouldBe(1);
    }

    [Fact]
    public async Task Service_day_is_taken_in_the_clinic_time_zone()
    {
        var lateEveningInNewYork = new DateTimeOffset(2026, 10, 17, 22, 0, 0, TimeSpan.FromHours(-4));
        await _harness.ProcessAsync(
            TestEvents.Vaccination("Lepto", lateEveningInNewYork.AddHours(-20)),
            TestEvents.Appointment("completed", Guid.NewGuid(), lateEveningInNewYork, "America/New_York"),
            TestEvents.Vaccination("Rabies", lateEveningInNewYork.AddMinutes(30)),
            TestEvents.Vaccination("Bordetella", lateEveningInNewYork.AddHours(3)));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.ServiceDate.ShouldBe(new DateOnly(2026, 10, 17));
        invoice.ClinicTimezone.ShouldBe("America/New_York");
        invoice.Lines.Select(line => line.Description).ShouldBe(["Consultation", "Lepto", "Rabies"]);
        Store.RecordRows.Single(record => record.Description == "Bordetella").IsAttached.ShouldBeFalse();
    }

    [Fact]
    public async Task No_show_announced_now_when_recent_and_at_its_own_time_when_replayed()
    {
        var recent = TestEvents.Appointment("no_show", Guid.NewGuid(), _harness.Clock.GetUtcNow().AddDays(-1));
        var replayed = TestEvents.Appointment("no_show", Guid.NewGuid(), _harness.Clock.GetUtcNow().AddYears(-1));

        await _harness.ProcessAsync(recent, replayed);

        Store.OutboxRows.Select(message => message.OccurredAt).ShouldBe([_harness.Clock.GetUtcNow(), replayed.Time]);
        Store.InvoiceRows.Select(invoice => invoice.IssuedAt).ShouldBe([recent.Time, replayed.Time]);
    }

    [Fact]
    public async Task A_same_day_record_is_billed_on_one_invoice_only()
    {
        await _harness.ProcessAsync(
            TestEvents.Vaccination("Rabies", VisitStart),
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart.AddHours(4)));

        Store.InvoiceRows.Count.ShouldBe(2);
        Store.InvoiceRows.Sum(invoice => invoice.Lines.Count(line => line.Code == PriceCodes.Vaccine)).ShouldBe(1);
        Store.InvoiceRows.Select(invoice => invoice.Number[^6..]).ShouldBe(["000001", "000002"]);
    }

    [Fact]
    public async Task The_same_envelope_is_applied_once()
    {
        var completed = TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart);
        var record = TestEvents.Vaccination("Rabies", VisitStart);

        var outcomes = new List<EventProcessingOutcome>();
        foreach (var envelope in new[] { completed, record, completed, record })
        {
            outcomes.Add(await _harness.Processor.ProcessAsync(envelope, CancellationToken.None));
        }

        outcomes.ShouldBe([EventProcessingOutcome.Applied, EventProcessingOutcome.Applied, EventProcessingOutcome.Duplicate, EventProcessingOutcome.Duplicate]);
        Store.InvoiceRows.ShouldHaveSingleItem().Lines.Count.ShouldBe(2);
        Store.ProcessedRows.Count.ShouldBe(2);
    }

    [Fact]
    public async Task A_redelivered_record_with_a_new_envelope_id_is_not_billed_twice()
    {
        var recordId = Guid.NewGuid();
        await _harness.ProcessAsync(
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Vaccination("Rabies", VisitStart, recordId),
            TestEvents.Vaccination("Rabies", VisitStart, recordId));

        Store.InvoiceRows.ShouldHaveSingleItem().Lines.Count.ShouldBe(2);
    }

    [Fact]
    public async Task A_second_completion_of_the_same_appointment_creates_no_second_invoice()
    {
        var appointmentId = Guid.NewGuid();
        await _harness.ProcessAsync(
            TestEvents.Appointment("completed", appointmentId, VisitStart),
            TestEvents.Appointment("completed", appointmentId, VisitStart),
            TestEvents.Appointment("no_show", appointmentId, VisitStart));

        Store.InvoiceRows.ShouldHaveSingleItem();
    }

    [Fact]
    public async Task No_show_creates_an_issued_invoice_with_the_fee()
    {
        var noShow = TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart);

        await _harness.ProcessAsync(noShow);

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Status.ShouldBe(InvoiceStatus.Issued);
        invoice.IssuedAt.ShouldBe(noShow.Time);
        invoice.Lines.ShouldHaveSingleItem().Code.ShouldBe(PriceCodes.NoShow);
        invoice.TotalCents.ShouldBe(2500);
        var message = Store.OutboxRows.ShouldHaveSingleItem();
        message.EventType.ShouldBe(InvoiceEvents.Issued);
        message.Topic.ShouldBe(InvoiceEvents.Topic);
        message.MessageKey.ShouldBe(invoice.Id.ToString());
    }

    [Theory]
    [InlineData("requested")]
    [InlineData("confirmed")]
    [InlineData("cancelled")]
    public async Task Other_appointment_statuses_create_no_invoice(string status)
    {
        await _harness.ProcessAsync(TestEvents.Appointment(status, Guid.NewGuid(), VisitStart));

        Store.InvoiceRows.ShouldBeEmpty();
        Store.ProcessedRows.ShouldHaveSingleItem();
    }

    [Fact]
    public async Task The_price_list_is_created_lazily_with_the_clinic_currency_and_time_zone()
    {
        await _harness.ProcessAsync(TestEvents.Appointment("confirmed", Guid.NewGuid(), VisitStart, "America/Chicago"));

        var priceList = Store.PriceListRows.ShouldHaveSingleItem();
        priceList.Currency.ShouldBe("USD");
        priceList.ClinicTimezone.ShouldBe("America/Chicago");
    }

    [Fact]
    public async Task Currency_stays_what_the_clinic_has_when_the_time_zone_changes()
    {
        await _harness.PriceLists.ReplaceItemsAsync(TestEvents.ClinicId, [new PriceListItem(PriceCodes.Consult, "Exam", 6000)], null, CancellationToken.None);
        Store.PriceListRows.Single().Currency.ShouldBe("EUR");

        await _harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart, "America/Chicago"));
        Store.PriceListRows.Single().Currency.ShouldBe("EUR");
        Store.InvoiceRows.Single().Currency.ShouldBe("EUR");
        Store.InvoiceRows.Single().TotalCents.ShouldBe(6000);
        Store.PriceListRows.Single().ClinicTimezone.ShouldBe("America/Chicago");
    }

    [Fact]
    public async Task Older_events_without_a_clinic_name_use_the_hash_prefix()
    {
        await _harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart, clinicName: null));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Number.ShouldBe($"{ClinicPrefix.FromClinicId(TestEvents.ClinicId)}-2026-000001");
        invoice.ClinicName.ShouldBeNull();
        Store.PriceListRows.ShouldHaveSingleItem().ClinicName.ShouldBeNull();
    }

    [Fact]
    public async Task The_stored_clinic_name_is_used_when_a_later_event_has_none()
    {
        await _harness.ProcessAsync(
            TestEvents.Appointment("confirmed", Guid.NewGuid(), VisitStart, clinicName: null),
            TestEvents.Appointment("requested", Guid.NewGuid(), VisitStart, clinicName: "Canal Street Vets"),
            TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart, clinicName: null));

        Store.PriceListRows.ShouldHaveSingleItem().ClinicName.ShouldBe("Canal Street Vets");
        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Number.ShouldBe("CS-2026-000001");
        invoice.ClinicName.ShouldBe("Canal Street Vets");
    }

    [Fact]
    public async Task A_renamed_clinic_updates_the_stored_name()
    {
        await _harness.ProcessAsync(
            TestEvents.Appointment("confirmed", Guid.NewGuid(), VisitStart),
            TestEvents.Appointment("confirmed", Guid.NewGuid(), VisitStart, clinicName: "Prairie Animal Clinic"));

        Store.PriceListRows.ShouldHaveSingleItem().ClinicName.ShouldBe("Prairie Animal Clinic");
    }

    [Fact]
    public async Task Clinic_prices_are_used_for_new_lines()
    {
        await _harness.ProcessAsync(TestEvents.Appointment("confirmed", Guid.NewGuid(), VisitStart));
        Store.PriceListRows[0].ReplaceItems([new PriceListItem(PriceCodes.Consult, "Exam", 6000)], VisitStart);

        await _harness.ProcessAsync(
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Vaccination("Rabies", VisitStart));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Lines.Select(line => (line.Description, line.UnitPriceCents)).ShouldBe([("Exam", 6000L), ("Rabies", 3500L)]);
    }

    [Fact]
    public async Task Unknown_event_types_are_skipped()
    {
        var envelope = TestEvents.Envelope("petportal.appointment.rescheduled.v1", "x", VisitStart, new { appointmentId = Guid.NewGuid() });

        var outcome = await _harness.Processor.ProcessAsync(envelope, CancellationToken.None);

        outcome.ShouldBe(EventProcessingOutcome.Skipped);
        Store.ProcessedRows.ShouldBeEmpty();
        Store.TransactionCount.ShouldBe(0);
    }

    [Fact]
    public async Task Invalid_data_for_a_known_type_is_reported_as_malformed()
    {
        var envelope = TestEvents.Envelope(EventTypes.AppointmentCompleted, "x", VisitStart, new { appointmentId = "not-a-uuid" });

        await Should.ThrowAsync<MalformedEventException>(() => _harness.Processor.ProcessAsync(envelope, CancellationToken.None));
        Store.InvoiceRows.ShouldBeEmpty();
    }

    [Fact]
    public async Task Records_beyond_the_line_limit_wait_in_the_projection()
    {
        var sameDay = Enumerable.Range(0, Invoice.MaxLines)
            .Select(minute => TestEvents.Vaccination($"Vaccine {minute}", VisitStart.AddMinutes(minute)))
            .ToArray();
        await _harness.ProcessAsync(sameDay);
        await _harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        await _harness.ProcessAsync(TestEvents.Vaccination("Late", VisitStart.AddHours(2)));

        var invoice = Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.Lines.Count.ShouldBe(Invoice.MaxLines);
        Store.RecordRows.Count(record => record.IsAttached).ShouldBe(Invoice.MaxLines - 1);
        Store.RecordRows.Single(record => record.Description == $"Vaccine {Invoice.MaxLines - 1}").IsAttached.ShouldBeFalse();
        Store.RecordRows.Single(record => record.Description == "Late").IsAttached.ShouldBeFalse();
    }
}
