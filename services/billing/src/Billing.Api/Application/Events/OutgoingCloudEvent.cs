using System.Text.Json.Serialization;

namespace Billing.Api.Application.Events;

public sealed record OutgoingCloudEvent<TData>(
    [property: JsonPropertyName("id")] Guid Id,
    [property: JsonPropertyName("type")] string Type,
    [property: JsonPropertyName("time")] DateTimeOffset Time,
    [property: JsonPropertyName("subject")] string Subject,
    [property: JsonPropertyName("data")] TData Data)
{
    [JsonPropertyName("specversion")]
    [JsonPropertyOrder(-3)]
    public string SpecVersion => CloudEventEnvelope.SupportedSpecVersion;

    [JsonPropertyName("source")]
    [JsonPropertyOrder(-2)]
    public string Source => EventSources.Billing;

    [JsonPropertyName("datacontenttype")]
    [JsonPropertyOrder(-1)]
    public string DataContentType => CloudEventEnvelope.JsonContentType;
}
