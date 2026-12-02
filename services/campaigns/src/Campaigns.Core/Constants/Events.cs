namespace Campaigns.Core.Constants;

public static class EventTopics
{
    public const string Appointments = "petportal.appointments";
    public const string Billing = "petportal.billing";
    public const string Notifications = "petportal.notifications";

    public static IReadOnlyList<string> Consumed { get; } = [Appointments, Billing, Notifications];
}

public static class EventTypes
{
    public const string AppointmentConfirmed = "petportal.appointment.confirmed.v1";
    public const string AppointmentReminder = "petportal.appointment.reminder.v1";
    public const string InvoiceIssued = "petportal.invoice.issued.v1";
    public const string NotificationRead = "petportal.notification.read.v1";

    private static readonly HashSet<string> Handled = [AppointmentConfirmed, AppointmentReminder, InvoiceIssued, NotificationRead];

    public static bool IsHandled(string type) => Handled.Contains(type);
}
