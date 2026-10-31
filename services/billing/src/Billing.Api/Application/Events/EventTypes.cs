namespace Billing.Api.Application.Events;

public static class EventTypes
{
    public const string AppointmentRequested = "petportal.appointment.requested.v1";
    public const string AppointmentConfirmed = "petportal.appointment.confirmed.v1";
    public const string AppointmentCompleted = "petportal.appointment.completed.v1";
    public const string AppointmentCancelled = "petportal.appointment.cancelled.v1";
    public const string AppointmentNoShow = "petportal.appointment.no_show.v1";
    public const string RecordCreated = "petportal.record.created.v1";
    public const string InvoiceIssued = "petportal.invoice.issued.v1";
    public const string InvoicePaid = "petportal.invoice.paid.v1";
    public const string InvoiceVoid = "petportal.invoice.void.v1";

    private static readonly HashSet<string> AppointmentTypes =
    [
        AppointmentRequested,
        AppointmentConfirmed,
        AppointmentCompleted,
        AppointmentCancelled,
        AppointmentNoShow,
    ];

    public static bool IsAppointment(string type) => AppointmentTypes.Contains(type);

    public static bool IsRecordCreated(string type) => type == RecordCreated;

    public static bool IsHandled(string type) => IsAppointment(type) || IsRecordCreated(type);
}
