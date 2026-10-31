using Billing.Api.Application.Events;
using Billing.Api.Application.Outbox;
using Billing.Api.Application.Persistence;
using Billing.Api.Domain;

namespace Billing.Api.Application.Handlers;

public sealed class AppointmentBillingHandler(IBillingStore store, PriceListProvisioner priceLists, TimeProvider timeProvider)
{
    public async Task HandleAsync(CloudEventEnvelope envelope, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(envelope);
        var appointment = CloudEventParser.ReadData<AppointmentEventData>(envelope);
        var priceList = await priceLists.EnsureForClinicAsync(
            appointment.ClinicId,
            appointment.ClinicName,
            appointment.ClinicTimezone,
            envelope.Time,
            cancellationToken);

        switch (envelope.Type)
        {
            case EventTypes.AppointmentCompleted:
                await CreateDraftForCompletedAsync(envelope, appointment, priceList, cancellationToken);
                break;
            case EventTypes.AppointmentNoShow:
                await CreateNoShowInvoiceAsync(envelope, appointment, priceList, cancellationToken);
                break;
            default:
                break;
        }
    }

    private async Task CreateDraftForCompletedAsync(
        CloudEventEnvelope envelope,
        AppointmentEventData appointment,
        PriceList priceList,
        CancellationToken cancellationToken)
    {
        if (await store.Invoices.ExistsForAppointmentAsync(appointment.AppointmentId, cancellationToken))
        {
            return;
        }

        var invoice = await CreateInvoiceAsync(envelope, appointment, priceList, cancellationToken);
        invoice.AddLine(InvoiceLineSpec.FromPriceList(priceList, PriceCodes.Consult));
        var timezone = invoice.ClinicTimezone;
        var sameDayRecords = await store.BillableRecords.ListUnattachedForPetBetweenAsync(
            appointment.PetId,
            ClinicTimeZone.StartOfDay(invoice.ServiceDate, timezone),
            ClinicTimeZone.StartOfDay(invoice.ServiceDate.AddDays(1), timezone),
            cancellationToken);
        foreach (var record in sameDayRecords.OrderBy(record => record.OccurredAt).ThenBy(record => record.SourceKey, StringComparer.Ordinal))
        {
            record.AttachTo(invoice, priceList);
        }

        store.Invoices.Add(invoice);
    }

    private async Task CreateNoShowInvoiceAsync(
        CloudEventEnvelope envelope,
        AppointmentEventData appointment,
        PriceList priceList,
        CancellationToken cancellationToken)
    {
        if (await store.Invoices.ExistsForAppointmentAsync(appointment.AppointmentId, cancellationToken))
        {
            return;
        }

        var invoice = await CreateInvoiceAsync(envelope, appointment, priceList, cancellationToken);
        invoice.AddLine(InvoiceLineSpec.FromPriceList(priceList, PriceCodes.NoShow));
        invoice.Issue(envelope.Time, AnnouncementTime.For(envelope.Time, timeProvider.GetUtcNow()));
        store.Invoices.Add(invoice);
    }

    private async Task<Invoice> CreateInvoiceAsync(
        CloudEventEnvelope envelope,
        AppointmentEventData appointment,
        PriceList priceList,
        CancellationToken cancellationToken)
    {
        var timezone = ClinicTimeZone.Normalize(appointment.ClinicTimezone) ?? priceList.ClinicTimezone;
        var serviceDate = ClinicTimeZone.LocalDate(appointment.StartsAt, timezone);
        var sequence = await store.InvoiceNumbers.NextAsync(appointment.ClinicId, serviceDate.Year, cancellationToken);
        var clinicName = ClinicName.Normalize(appointment.ClinicName) ?? priceList.ClinicName;
        var header = new InvoiceHeader(
            Guid.CreateVersion7(envelope.Time),
            InvoiceNumber.For(appointment.ClinicId, clinicName, serviceDate.Year, sequence),
            appointment.ClinicId,
            clinicName,
            timezone,
            appointment.AppointmentId,
            appointment.PetId,
            appointment.PetName,
            appointment.OwnerUserId,
            priceList.Currency,
            serviceDate,
            appointment.EndsAt.ToUniversalTime());
        return Invoice.CreateDraft(header, envelope.Time.ToUniversalTime(), timeProvider.GetUtcNow());
    }
}
