using Billing.Core.Constants;
using Billing.Core.Entities;
using Billing.Core.Interfaces;
using Billing.Core.Models;
using PetPortal.Messaging.Abstractions.IntegrationEvents;

namespace Billing.Core.Services;

public sealed class AppointmentBillingHandler(IBillingStore store, PriceListProvisioner priceLists, TimeProvider timeProvider)
{
    public async Task HandleAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        var appointment = CloudEventParser.ReadData<AppointmentEventData>(envelope);
        var priceList = await priceLists.EnsureForClinicAsync(
            appointment.ClinicId,
            appointment.ClinicName,
            appointment.ClinicTimezone,
            envelope.Time,
            cancellationToken);

        if (!CreatesInvoice(envelope.Type)
            || await store.Invoices.ExistsForAppointmentAsync(appointment.AppointmentId, cancellationToken))
        {
            return;
        }

        var invoice = await CreateInvoiceAsync(envelope, appointment, priceList, cancellationToken);
        if (envelope.Type == EventTypes.AppointmentNoShow)
        {
            ChargeNoShow(invoice, envelope, priceList);
        }
        else
        {
            await ChargeVisitAsync(invoice, priceList, cancellationToken);
        }

        store.Invoices.Add(invoice);
    }

    private static bool CreatesInvoice(string eventType) =>
        eventType is EventTypes.AppointmentCompleted or EventTypes.AppointmentNoShow;

    private async Task ChargeVisitAsync(Invoice invoice, PriceList priceList, CancellationToken cancellationToken)
    {
        invoice.AddLine(InvoiceLineSpec.FromPriceList(priceList, PriceCodes.Consult));
        var timezone = invoice.ClinicTimezone;
        var sameDayRecords = await store.BillableRecords.ListUnattachedForPetBetweenAsync(
            invoice.ClinicId,
            invoice.PetId,
            ClinicTimeZone.StartOfDay(invoice.ServiceDate, timezone),
            ClinicTimeZone.StartOfDay(invoice.ServiceDate.AddDays(1), timezone),
            cancellationToken);
        foreach (var record in sameDayRecords.OrderBy(record => record.OccurredAt).ThenBy(record => record.SourceKey, StringComparer.Ordinal))
        {
            if (!record.TryAttachTo(invoice, priceList))
            {
                return;
            }
        }
    }

    private void ChargeNoShow(Invoice invoice, CloudEventEnvelope envelope, PriceList priceList)
    {
        invoice.AddLine(InvoiceLineSpec.FromPriceList(priceList, PriceCodes.NoShow));
        invoice.Issue(envelope.Time, AnnouncementTime.For(envelope.Time, timeProvider.GetUtcNow()));
    }

    private async Task<Invoice> CreateInvoiceAsync(
        CloudEventEnvelope envelope,
        AppointmentEventData appointment,
        PriceList priceList,
        CancellationToken cancellationToken)
    {
        var timezone = ClinicTimeZone.Normalize(appointment.ClinicTimezone) ?? priceList.ClinicTimezone;
        var serviceDate = ClinicTimeZone.LocalDate(appointment.StartsAt, timezone);
        var clinicName = ClinicName.Normalize(appointment.ClinicName) ?? priceList.ClinicName;
        var number = await store.InvoiceNumbers.NextNumberAsync(appointment.ClinicId, clinicName, serviceDate.Year, cancellationToken);
        var header = new InvoiceHeader(
            InvoiceId: Guid.CreateVersion7(envelope.Time),
            Number: number,
            ClinicId: appointment.ClinicId,
            ClinicName: clinicName,
            ClinicTimezone: timezone,
            AppointmentId: appointment.AppointmentId,
            PetId: appointment.PetId,
            PetName: appointment.PetName,
            OwnerUserId: appointment.OwnerUserId,
            Currency: priceList.Currency,
            ServiceDate: serviceDate,
            AppointmentEndsAt: appointment.EndsAt.ToUniversalTime());
        return Invoice.CreateDraft(header, envelope.Time.ToUniversalTime(), timeProvider.GetUtcNow());
    }
}
