using System.Globalization;
using System.Text.Json;
using Billing.Domain.BillableRecords;
using Billing.Domain.Invoices;
using Billing.Domain.PriceLists;

namespace Billing.Application.BillableRecords;

public static class BillableRecordExtractor
{
    public const string VaccinationKind = "vaccination";
    public const string MedicationKind = "medication";
    public const string VisitKind = "visit";
    public const string LabKind = "lab";
    public const string ImagingKind = "imaging";
    public const string ProcedureKind = "procedure";

    public static IReadOnlyList<BillableRecord> Extract(RecordCreatedData record)
    {
        ArgumentNullException.ThrowIfNull(record);
        return record.Kind switch
        {
            VaccinationKind => FromNamedRecord(record, "vaccine", PriceCodes.Vaccine),
            MedicationKind => FromNamedRecord(record, "name", PriceCodes.Medication),
            VisitKind => FromVisitMedications(record),
            LabKind => FromNamedRecord(record, "test", PriceCodes.Lab),
            ImagingKind => FromNamedRecord(record, "region", PriceCodes.Imaging),
            ProcedureKind => FromNamedRecord(record, "procedure", PriceCodes.Procedure),
            _ => [],
        };
    }

    private static List<BillableRecord> FromNamedRecord(RecordCreatedData record, string nameProperty, string code)
    {
        var name = ReadString(record.Data, nameProperty);
        return name is null ? [] : [Create(record, record.RecordId.ToString(), code, name)];
    }

    private static List<BillableRecord> FromVisitMedications(RecordCreatedData record)
    {
        if (record.Data.ValueKind != JsonValueKind.Object
            || !record.Data.TryGetProperty("medications", out var medications)
            || medications.ValueKind != JsonValueKind.Array)
        {
            return [];
        }

        var billable = new List<BillableRecord>();
        var index = 0;
        foreach (var medication in medications.EnumerateArray())
        {
            var name = ReadString(medication, "name");
            if (name is not null)
            {
                var sourceKey = string.Create(CultureInfo.InvariantCulture, $"{record.RecordId}:{index}");
                billable.Add(Create(record, sourceKey, PriceCodes.Medication, name));
            }

            index++;
        }

        return billable;
    }

    private static BillableRecord Create(RecordCreatedData record, string sourceKey, string code, string description) =>
        new(sourceKey, record.RecordId, record.PetId, record.ClinicId, code, description, record.OccurredAt);

    private static string? ReadString(JsonElement element, string property)
    {
        if (element.ValueKind != JsonValueKind.Object
            || !element.TryGetProperty(property, out var value)
            || value.ValueKind != JsonValueKind.String)
        {
            return null;
        }

        var text = value.GetString()?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return null;
        }

        return text.Length > InvoiceLineSpec.MaxDescriptionLength ? text[..InvoiceLineSpec.MaxDescriptionLength] : text;
    }
}
