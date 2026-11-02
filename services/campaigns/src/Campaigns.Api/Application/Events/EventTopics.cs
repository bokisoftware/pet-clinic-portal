namespace Campaigns.Api.Application.Events;

public static class EventTopics
{
    public const string Appointments = "petportal.appointments";
    public const string Billing = "petportal.billing";
    public const string Notifications = "petportal.notifications";
    public const string Campaigns = "petportal.campaigns";

    public static IReadOnlyList<string> Consumed { get; } = [Appointments, Billing, Notifications];
}
