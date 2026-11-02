using System.Text.Json;

namespace Campaigns.Api.Application.Events;

public static class EventJson
{
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web);
}
