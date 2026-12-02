using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Billing.Core.Constants;
using Billing.Core.Dtos;
using Billing.Core.Entities;
using Billing.Core.Models;
using Billing.Core.Services;
using Billing.Core.Tests.Support;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Core.Tests.Schemas;

public sealed class ContractTests
{
    private static readonly DateTimeOffset IssuedAt = new(2026, 10, 18, 8, 30, 0, TimeSpan.Zero);

    [Fact]
    public void Appointment_completed_example_parses()
    {
        var envelope = CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(ContractSchemas.ReadExample("appointment.completed.json")));
        var data = CloudEventParser.ReadData<AppointmentEventData>(envelope);

        envelope.Type.ShouldBe(EventTypes.AppointmentCompleted);
        envelope.Id.ShouldBe(Guid.Parse("2a000000-0000-4000-8000-000000000001"));
        envelope.Time.ShouldBe(new DateTimeOffset(2026, 10, 17, 8, 31, 0, TimeSpan.Zero));
        data.PetName.ShouldBe("Max");
        data.ClinicName.ShouldBe("Northpaw");
        data.ClinicTimezone.ShouldBe("Europe/Berlin");
        data.EndsAt.ShouldBe(new DateTimeOffset(2026, 10, 17, 8, 30, 0, TimeSpan.Zero));
    }

    [Fact]
    public void Record_created_example_parses_into_billable_medication()
    {
        var envelope = CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(ContractSchemas.ReadExample("record.created.json")));
        var data = CloudEventParser.ReadData<RecordCreatedData>(envelope);

        data.Kind.ShouldBe("visit");
        BillableRecordExtractor.Extract(data)
            .ShouldHaveSingleItem().Description.ShouldBe("Otic drops");
    }

    [Fact]
    public async Task Examples_processed_in_either_order_bill_the_visit_medication()
    {
        var appointment = Encoding.UTF8.GetBytes(ContractSchemas.ReadExample("appointment.completed.json"));
        var record = Encoding.UTF8.GetBytes(ContractSchemas.ReadExample("record.created.json"));

        foreach (var order in new[] { new[] { appointment, record }, new[] { record, appointment } })
        {
            var harness = new BillingHarness();
            await harness.ProcessAsync([.. order.Select(bytes => CloudEventParser.ParseEnvelope(bytes))]);

            var invoice = harness.Store.InvoiceRows.ShouldHaveSingleItem();
            invoice.TotalCents.ShouldBe(6000);
            invoice.Lines.Select(line => line.Code).ShouldBe([PriceCodes.Consult, PriceCodes.Medication]);
        }
    }

    [Fact]
    public async Task Example_appointment_numbers_the_invoice_with_the_clinic_initials()
    {
        var harness = new BillingHarness();

        await harness.ProcessAsync(CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(ContractSchemas.ReadExample("appointment.completed.json"))));

        harness.Store.InvoiceRows.ShouldHaveSingleItem().Number.ShouldBe("NO-2026-000001");
    }

    [Fact]
    public async Task A_renamed_clinic_keeps_the_invoice_prefix_it_started_with()
    {
        var harness = new BillingHarness();
        var visit = new DateTimeOffset(2026, 10, 17, 8, 0, 0, TimeSpan.Zero);

        await harness.ProcessAsync(
            TestEvents.Appointment("completed", Guid.NewGuid(), visit, clinicName: "Harbour Vets"),
            TestEvents.Appointment("completed", Guid.NewGuid(), visit.AddDays(1), clinicName: "Sunny Paws Clinic"));

        harness.Store.InvoiceRows.Select(invoice => invoice.Number).ShouldBe(["HA-2026-000001", "HA-2026-000002"]);
    }

    [Fact]
    public async Task An_older_appointment_event_without_clinic_name_is_still_billed()
    {
        var example = JsonNode.Parse(ContractSchemas.ReadExample("appointment.completed.json"))!;
        example["data"]!.AsObject().Remove("clinicName");
        var harness = new BillingHarness();

        await harness.ProcessAsync(CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(example.ToJsonString())));

        var invoice = harness.Store.InvoiceRows.ShouldHaveSingleItem();
        invoice.ClinicName.ShouldBeNull();
        invoice.Number.ShouldBe($"{ClinicPrefix.FromClinicId(invoice.ClinicId)}-2026-000001");
    }

    [Theory]
    [InlineData("appointment.completed.json")]
    [InlineData("record.created.json")]
    [InlineData("invoice.issued.json")]
    public void Examples_match_the_envelope_schema(string example)
    {
        using var document = JsonDocument.Parse(ContractSchemas.ReadExample(example));

        ContractSchemas.Validate(ContractSchemas.Envelope, document.RootElement).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void Consumed_example_data_matches_the_data_schemas()
    {
        using var appointment = JsonDocument.Parse(ContractSchemas.ReadExample("appointment.completed.json"));
        using var record = JsonDocument.Parse(ContractSchemas.ReadExample("record.created.json"));

        ContractSchemas.Validate(ContractSchemas.Appointment, appointment.RootElement.GetProperty("data")).IsValid.ShouldBeTrue();
        ContractSchemas.Validate(ContractSchemas.Record, record.RootElement.GetProperty("data")).IsValid.ShouldBeTrue();
    }

    [Theory]
    [InlineData(InvoiceStatus.Issued)]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Void)]
    public void Produced_invoice_events_match_the_envelope_and_invoice_schemas(InvoiceStatus status)
    {
        var invoice = IssuedInvoice();
        if (status == InvoiceStatus.Paid)
        {
            invoice.Pay(PaymentMethods.Card, "MOCK-1", IssuedAt.AddDays(1));
        }
        else if (status == InvoiceStatus.Void)
        {
            invoice.Void(IssuedAt.AddDays(1));
        }

        var message = InvoiceEventFactory.CreateMessage(invoice, invoice.PendingStatusChanges[^1]);
        using var document = JsonDocument.Parse(message.Payload);
        var root = document.RootElement;

        ContractSchemas.Validate(ContractSchemas.Envelope, root).IsValid.ShouldBeTrue(message.Payload);
        ContractSchemas.Validate(ContractSchemas.Invoice, root.GetProperty("data")).IsValid.ShouldBeTrue(message.Payload);
        root.GetProperty("type").GetString().ShouldBe($"petportal.invoice.{status.ToName()}.v1");
        root.GetProperty("source").GetString().ShouldBe(InvoiceEvents.Source);
        root.GetProperty("subject").GetString().ShouldBe(invoice.Id.ToString());
        root.GetProperty("data").GetProperty("status").GetString().ShouldBe(status.ToName());
        message.MessageKey.ShouldBe(invoice.Id.ToString());
        message.Id.ShouldBe(root.GetProperty("id").GetGuid());
    }

    [Fact]
    public void Voiding_a_draft_publishes_a_null_issued_at_that_still_matches_the_schema()
    {
        var invoice = TestInvoices.Draft();
        invoice.Void(IssuedAt);

        var message = InvoiceEventFactory.CreateMessage(invoice, invoice.PendingStatusChanges.Single());
        using var document = JsonDocument.Parse(message.Payload);

        document.RootElement.GetProperty("data").GetProperty("issuedAt").ValueKind.ShouldBe(JsonValueKind.Null);
        ContractSchemas.Validate(ContractSchemas.Invoice, document.RootElement.GetProperty("data")).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void The_schemas_reject_invalid_invoice_events()
    {
        var invoice = IssuedInvoice();
        var payload = InvoiceEventFactory.CreateMessage(invoice, invoice.PendingStatusChanges[^1]).Payload;
        using var badCurrency = JsonDocument.Parse(payload.Replace("\"EUR\"", "\"euro\"", StringComparison.Ordinal));
        using var badSource = JsonDocument.Parse(payload.Replace(InvoiceEvents.Source, "/petportal/elsewhere", StringComparison.Ordinal));

        ContractSchemas.Validate(ContractSchemas.Invoice, badCurrency.RootElement.GetProperty("data")).IsValid.ShouldBeFalse();
        ContractSchemas.Validate(ContractSchemas.Envelope, badSource.RootElement).IsValid.ShouldBeFalse();
    }

    [Fact]
    public void Drafts_have_no_event_type()
    {
        Should.Throw<ArgumentOutOfRangeException>(() => InvoiceEventFactory.EventTypeFor(InvoiceStatus.Draft));
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("null")]
    [InlineData("""{"specversion":"0.3","id":"2a000000-0000-4000-8000-000000000001","source":"/petportal/api","type":"t","time":"2026-10-17T08:31:00Z","subject":"s","datacontenttype":"application/json","data":{}}""")]
    [InlineData("""{"specversion":"1.0","id":"2a000000-0000-4000-8000-000000000001","source":"/petportal/api","type":"t","time":"2026-10-17T08:31:00Z","subject":"s","datacontenttype":"application/json","data":[]}""")]
    [InlineData("""{"specversion":"1.0","source":"/petportal/api","type":"t","time":"2026-10-17T08:31:00Z","subject":"s","datacontenttype":"application/json","data":{}}""")]
    public void Malformed_envelopes_are_rejected(string json)
    {
        Should.Throw<MalformedEventException>(() => CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(json)));
    }

    private static Invoice IssuedInvoice()
    {
        var invoice = TestInvoices.Draft();
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Medication, "Otic drops", 1, 1500));
        invoice.Issue(IssuedAt);
        return invoice;
    }
}
