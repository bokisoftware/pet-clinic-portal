using System.Text.Json;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace Billing.Application.Scheduling;

public sealed class DemoPaymentPlan
{
    public DemoPaymentPlan(IEnumerable<Guid> unpaidAppointmentIds)
    {
        ArgumentNullException.ThrowIfNull(unpaidAppointmentIds);
        UnpaidAppointmentIds = unpaidAppointmentIds.ToHashSet();
    }

    public static DemoPaymentPlan None { get; } = new([]);

    public IReadOnlySet<Guid> UnpaidAppointmentIds { get; }

    public static DemoPaymentPlan Load(string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return None;
        }

        var document = JsonSerializer.Deserialize<PlanDocument>(File.ReadAllText(path), EventJson.Options)
            ?? throw new JsonException("The demo plan is empty.");
        return new DemoPaymentPlan(document.UnpaidAppointmentIds
            ?? throw new JsonException("The demo plan has no unpaidAppointmentIds."));
    }

    public static bool CanLoad(string? path)
    {
        try
        {
            Load(path);
            return true;
        }
        catch (Exception exception) when (exception is IOException or UnauthorizedAccessException or JsonException or ArgumentException or NotSupportedException)
        {
            return false;
        }
    }

    private sealed record PlanDocument(List<Guid>? UnpaidAppointmentIds);
}
