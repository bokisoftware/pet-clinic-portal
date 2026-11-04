using System.Text.Json;

namespace PetPortal.BuildingBlocks.Application.IntegrationEvents;

public static class CloudEventParser
{
    public static CloudEventEnvelope ParseEnvelope(ReadOnlySpan<byte> utf8Json)
    {
        CloudEventEnvelope? envelope;
        try
        {
            envelope = JsonSerializer.Deserialize<CloudEventEnvelope>(utf8Json, EventJson.Options);
        }
        catch (JsonException exception)
        {
            throw new MalformedEventException("The message is not a CloudEvents JSON envelope.", exception);
        }

        if (envelope is null)
        {
            throw new MalformedEventException("The message is empty.");
        }

        if (envelope.SpecVersion != CloudEventEnvelope.SupportedSpecVersion)
        {
            throw new MalformedEventException($"Unsupported CloudEvents spec version '{envelope.SpecVersion}'.");
        }

        if (envelope.Data.ValueKind != JsonValueKind.Object)
        {
            throw new MalformedEventException("The CloudEvents data member must be a JSON object.");
        }

        return envelope;
    }

    public static TData ReadData<TData>(CloudEventEnvelope envelope)
        where TData : class
    {
        ArgumentNullException.ThrowIfNull(envelope);
        try
        {
            return envelope.Data.Deserialize<TData>(EventJson.Options)
                ?? throw new MalformedEventException($"Event {envelope.Id} has empty data.");
        }
        catch (JsonException exception)
        {
            throw new MalformedEventException($"Event {envelope.Id} of type {envelope.Type} has invalid data.", exception);
        }
    }
}
