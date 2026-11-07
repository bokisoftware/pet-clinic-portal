using System.Text.Json;

namespace PetPortal.Testing.Integration;

public readonly record struct ReceivedEvent(JsonElement CloudEvent, string? Traceparent)
{
    public const string TraceparentHeader = "traceparent";

    public string? Type => CloudEvent.GetProperty("type").GetString();

    public string? Subject => CloudEvent.GetProperty("subject").GetString();

    public JsonElement Data => CloudEvent.GetProperty("data");
}
