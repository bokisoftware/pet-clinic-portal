namespace Campaigns.Application.IntegrationEvents;

public static class EventTopics
{
    public const string Appointments = "petportal.appointments";
    public const string Billing = "petportal.billing";
    public const string Notifications = "petportal.notifications";

    public static IReadOnlyList<string> Consumed { get; } = [Appointments, Billing, Notifications];
}
