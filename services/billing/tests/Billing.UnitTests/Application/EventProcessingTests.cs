using Billing.Api.Application.Events;
using Billing.Api.Application.Handlers;
using Billing.Api.Domain;
using Billing.UnitTests.Support;

namespace Billing.UnitTests.Application;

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
    public async Task Records_that_arrive_after_the_invoice_was_issued_stay_in_the_projection()
    {
        await _harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        Store.InvoiceRows[0].Issue(VisitStart.AddDays(1));

        await _harness.ProcessAsync(TestEvents.Vaccination("Rabies", VisitStart));

        Store.InvoiceRows[0].Lines.Count.ShouldBe(1);
        Store.RecordRows.ShouldHaveSingleItem().IsAttached.ShouldBeFalse();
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
        message.EventType.ShouldBe(EventTypes.InvoiceIssued);
        message.Topic.ShouldBe(EventTopics.Billing);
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
    public async Task The_price_list_is_created_lazily_with_the_clinic_currency()
    {
        await _harness.ProcessAsync(
            TestEvents.Appointment("confirmed", Guid.NewGuid(), VisitStart, "America/Chicago"),
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart, "Europe/Paris"));

        var priceList = Store.PriceListRows.ShouldHaveSingleItem();
        priceList.Currency.ShouldBe("USD");
        Store.InvoiceRows.ShouldHaveSingleItem().Currency.ShouldBe("USD");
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
}
