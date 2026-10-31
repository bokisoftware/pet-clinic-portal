namespace Billing.Api.Domain;

public static class DefaultPriceList
{
    public const long ConsultCents = 4500;
    public const long VaccineCents = 3500;
    public const long MedicationCents = 1500;
    public const long NoShowCents = 2500;

    public static IReadOnlyList<PriceListItem> CreateItems() =>
    [
        new PriceListItem(PriceCodes.Consult, "Consultation", ConsultCents),
        new PriceListItem(PriceCodes.Vaccine, "Vaccination", VaccineCents),
        new PriceListItem(PriceCodes.Medication, "Medication", MedicationCents),
        new PriceListItem(PriceCodes.NoShow, "No-show fee", NoShowCents),
    ];

    public static PriceListItem ItemFor(string code) =>
        CreateItems().FirstOrDefault(item => item.Code == code)
        ?? new PriceListItem(code, code, 0);
}
