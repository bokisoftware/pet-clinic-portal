using System.Text.Json;
using Billing.Application.BillableRecords;
using Billing.Domain.Invoices;
using Billing.Domain.PriceLists;

namespace Billing.Application.Tests.BillableRecords;

public sealed class BillableRecordExtractorTests
{
    private static readonly DateTimeOffset OccurredAt = new(2026, 10, 17, 8, 20, 0, TimeSpan.Zero);

    private static RecordCreatedData Record(string kind, object data) => new()
    {
        RecordId = Guid.Parse("0f000000-0000-4000-8000-000000000001"),
        PetId = Guid.NewGuid(),
        ClinicId = Guid.NewGuid(),
        OwnerUserId = Guid.NewGuid(),
        Kind = kind,
        OccurredAt = OccurredAt,
        Data = JsonSerializer.SerializeToElement(data),
    };

    [Fact]
    public void Vaccination_becomes_a_vaccine_line_named_after_the_vaccine()
    {
        var billable = BillableRecordExtractor.Extract(Record("vaccination", new { vaccine = " Rabies ", nextDueAt = "2027-10-17" }));

        var record = billable.ShouldHaveSingleItem();
        record.Code.ShouldBe(PriceCodes.Vaccine);
        record.Description.ShouldBe("Rabies");
        record.SourceKey.ShouldBe("0f000000-0000-4000-8000-000000000001");
        record.OccurredAt.ShouldBe(OccurredAt);
    }

    [Fact]
    public void Medication_record_becomes_one_medication_line()
    {
        BillableRecordExtractor.Extract(Record("medication", new { name = "Antibiotic", dosage = "1/day" }))
            .ShouldHaveSingleItem().Code.ShouldBe(PriceCodes.Medication);
    }

    [Fact]
    public void Visit_becomes_one_medication_line_per_medication()
    {
        var billable = BillableRecordExtractor.Extract(Record("visit", new
        {
            diagnosis = "Otitis",
            medications = new object[] { new { name = "Drops", dosage = "x" }, new { dosage = "nameless" }, new { name = "Pills", dosage = "y" } },
        }));

        billable.Select(record => (record.Description, record.SourceKey)).ShouldBe(
        [
            ("Drops", "0f000000-0000-4000-8000-000000000001:0"),
            ("Pills", "0f000000-0000-4000-8000-000000000001:2"),
        ]);
    }

    [Theory]
    [InlineData("lab", "test", "Blood panel", PriceCodes.Lab)]
    [InlineData("imaging", "region", "Thorax", PriceCodes.Imaging)]
    [InlineData("procedure", "procedure", "Dental cleaning", PriceCodes.Procedure)]
    public void Diagnostics_and_procedures_become_one_line_each(string kind, string property, string name, string code)
    {
        var data = new Dictionary<string, string> { [property] = name, ["findings"] = "x", ["result"] = "y" };
        var record = BillableRecordExtractor.Extract(Record(kind, data)).ShouldHaveSingleItem();
        record.Code.ShouldBe(code);
        record.Description.ShouldBe(name);
    }

    [Theory]
    [InlineData("weight")]
    [InlineData("note")]
    [InlineData("allergy")]
    [InlineData("surgery")]
    public void Other_kinds_are_not_billable(string kind)
    {
        BillableRecordExtractor.Extract(Record(kind, new { kg = 3, text = "x" })).ShouldBeEmpty();
    }

    [Fact]
    public void Missing_or_empty_names_are_not_billable()
    {
        BillableRecordExtractor.Extract(Record("vaccination", new { vaccine = "  " })).ShouldBeEmpty();
        BillableRecordExtractor.Extract(Record("medication", new { name = 5 })).ShouldBeEmpty();
        BillableRecordExtractor.Extract(Record("visit", new { diagnosis = "x" })).ShouldBeEmpty();
        BillableRecordExtractor.Extract(Record("visit", new { medications = "none" })).ShouldBeEmpty();
    }

    [Fact]
    public void Very_long_names_are_cut_to_the_line_description_limit()
    {
        var billable = BillableRecordExtractor.Extract(Record("vaccination", new { vaccine = new string('v', 500) }));

        billable.ShouldHaveSingleItem().Description.Length.ShouldBe(InvoiceLineSpec.MaxDescriptionLength);
    }
}
