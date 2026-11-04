using System.Text.Json;

namespace PetPortal.BuildingBlocks.Application.IntegrationEvents;

public static class EventJson
{
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web);
}
