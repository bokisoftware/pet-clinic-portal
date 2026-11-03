using System.Globalization;
using Campaigns.Api.Application.Campaigns;
using Campaigns.Api.Application.Directory;
using Campaigns.Api.Application.Events;
using Campaigns.Api.Application.Mail;

namespace Campaigns.Api.Application.Handlers;

public sealed class TransactionalMail(IPortalDirectory directory, IMailSender sender, CampaignMail composer)
{
    private static readonly Dictionary<string, string> Symbols = new(StringComparer.Ordinal)
    {
        ["EUR"] = "€",
        ["GBP"] = "£",
        ["USD"] = "$",
    };

    public Task<bool> AppointmentConfirmedAsync(AppointmentEventData data, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(data);
        var when = LocalTime(data.StartsAt, data.ClinicTimezone);
        return SendAsync(
            data.OwnerUserId,
            data.ClinicName,
            $"Appointment confirmed: {data.PetName}, {when}",
            $"The appointment for {data.PetName} on {when} is confirmed.\n\nIf you cannot make it, cancel it in the portal so someone else can have the time.",
            cancellationToken);
    }

    public Task<bool> AppointmentReminderAsync(AppointmentEventData data, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(data);
        var when = LocalTime(data.StartsAt, data.ClinicTimezone);
        return SendAsync(
            data.OwnerUserId,
            data.ClinicName,
            $"Reminder: {data.PetName}, {when}",
            $"This is a reminder of the appointment for {data.PetName} on {when}.\n\nPlease arrive a few minutes early. See you soon.",
            cancellationToken);
    }

    public Task<bool> InvoiceIssuedAsync(InvoiceEventData data, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(data);
        var amount = Amount(data.TotalCents, data.Currency);
        return SendAsync(
            data.OwnerUserId,
            null,
            $"Invoice {data.InvoiceNumber}: {amount}",
            $"Invoice {data.InvoiceNumber} for {amount} is ready.\n\nYou can see the lines and pay it under Invoices in the portal.",
            cancellationToken);
    }

    public static string LocalTime(DateTimeOffset at, string? timezoneId)
    {
        var zone = !string.IsNullOrWhiteSpace(timezoneId) && TimeZoneInfo.TryFindSystemTimeZoneById(timezoneId, out var found)
            ? found
            : TimeZoneInfo.Utc;
        return TimeZoneInfo.ConvertTime(at, zone).ToString("ddd d MMM 'at' HH:mm", CultureInfo.InvariantCulture);
    }

    public static string Amount(long cents, string currency)
    {
        ArgumentNullException.ThrowIfNull(currency);
        var code = currency.Trim().ToUpperInvariant();
        var sign = cents < 0 ? "-" : string.Empty;
        var number = (Math.Abs((decimal)cents) / 100m).ToString("#,##0.00", CultureInfo.InvariantCulture);
        return Symbols.TryGetValue(code, out var symbol) ? $"{sign}{symbol}{number}" : $"{sign}{code} {number}";
    }

    private async Task<bool> SendAsync(Guid userId, string? clinicName, string subject, string body, CancellationToken cancellationToken)
    {
        var contact = await directory.FindContactAsync(userId, cancellationToken);
        if (contact is not { IsActive: true } || string.IsNullOrWhiteSpace(contact.Email))
        {
            return false;
        }

        var email = composer.Transactional(clinicName ?? contact.ClinicName, contact.Email.Trim(), contact.DisplayName, subject, body);
        await sender.SendAsync(email, cancellationToken);
        return true;
    }
}
