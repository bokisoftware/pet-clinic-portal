using System.Text.Json;

namespace PetPortal.Messaging.Abstractions.IntegrationEvents;

public static class EventJson
{
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web);
}
