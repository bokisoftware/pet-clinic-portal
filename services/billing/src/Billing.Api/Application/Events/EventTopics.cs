namespace Billing.Api.Application.Events;

public static class EventTopics
{
    public const string Appointments = "petportal.appointments";
    public const string Records = "petportal.records";
    public const string Billing = "petportal.billing";

    public static IReadOnlyList<string> Consumed { get; } = [Appointments, Records];
}
