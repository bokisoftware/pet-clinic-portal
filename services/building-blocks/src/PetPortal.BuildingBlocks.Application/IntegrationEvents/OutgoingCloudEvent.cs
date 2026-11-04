using System.Text.Json.Serialization;

namespace PetPortal.BuildingBlocks.Application.IntegrationEvents;

public sealed record OutgoingCloudEvent<TData>(
    [property: JsonPropertyName("id")] Guid Id,
    [property: JsonPropertyName("type")] string Type,
    [property: JsonPropertyName("time")] DateTimeOffset Time,
    [property: JsonPropertyName("subject")] string Subject,
    [property: JsonPropertyName("data")] TData Data,
    [property: JsonPropertyName("source"), JsonPropertyOrder(-2)] string Source)
{
    [JsonPropertyName("specversion")]
    [JsonPropertyOrder(-3)]
    public string SpecVersion => CloudEventEnvelope.SupportedSpecVersion;

    [JsonPropertyName("datacontenttype")]
    [JsonPropertyOrder(-1)]
    public string DataContentType => CloudEventEnvelope.JsonContentType;
}
