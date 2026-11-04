using System.Text.Json;
using System.Text.Json.Serialization;

namespace PetPortal.BuildingBlocks.Application.IntegrationEvents;

public sealed record CloudEventEnvelope
{
    public const string SupportedSpecVersion = "1.0";
    public const string JsonContentType = "application/json";

    [JsonPropertyName("specversion")]
    public required string SpecVersion { get; init; }

    [JsonPropertyName("id")]
    public required Guid Id { get; init; }

    [JsonPropertyName("source")]
    public required string Source { get; init; }

    [JsonPropertyName("type")]
    public required string Type { get; init; }

    [JsonPropertyName("time")]
    public required DateTimeOffset Time { get; init; }

    [JsonPropertyName("subject")]
    public required string Subject { get; init; }

    [JsonPropertyName("datacontenttype")]
    public required string DataContentType { get; init; }

    [JsonPropertyName("data")]
    public required JsonElement Data { get; init; }
}
