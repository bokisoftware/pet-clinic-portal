using System.Text.Json;

namespace Campaigns.Application.Seeding;

public sealed record DemoSeedPlan(IReadOnlyList<DemoSeedClinic> Clinics)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static DemoSeedPlan Parse(string json)
    {
        ArgumentNullException.ThrowIfNull(json);
        try
        {
            var plan = JsonSerializer.Deserialize<DemoSeedPlan>(json, Json);
            return plan?.Clinics is null ? throw new FormatException("The demo seed plan has no clinics.") : plan;
        }
        catch (JsonException exception)
        {
            throw new FormatException($"The demo seed plan is not valid JSON: {exception.Message}", exception);
        }
    }
}
