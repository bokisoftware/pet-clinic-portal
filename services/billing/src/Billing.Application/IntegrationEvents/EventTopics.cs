namespace Billing.Application.IntegrationEvents;

public static class EventTopics
{
    public const string Appointments = "petportal.appointments";
    public const string Records = "petportal.records";

    public static IReadOnlyList<string> Consumed { get; } = [Appointments, Records];
}
