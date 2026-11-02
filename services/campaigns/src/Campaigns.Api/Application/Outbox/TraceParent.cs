using System.Diagnostics;

namespace Campaigns.Api.Application.Outbox;

public static class TraceParent
{
    public static string? Current() =>
        Activity.Current is { IdFormat: ActivityIdFormat.W3C } activity ? activity.Id : null;
}
