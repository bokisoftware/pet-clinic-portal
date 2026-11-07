using System.Text.Json;

namespace Campaigns.Api.IntegrationTests.Support;

public static class CampaignsTopicEvents
{
    public static async Task<JsonElement> WaitForAsync(this TopicListener topic, string eventType, Func<JsonElement, bool> matches)
    {
        ArgumentNullException.ThrowIfNull(topic);
        return (await topic.WaitForAsync(message => message.Type == eventType && matches(message.Data))).CloudEvent;
    }

    public static IReadOnlyList<JsonElement> Received(this TopicListener topic, string eventType, Func<JsonElement, bool> matches)
    {
        ArgumentNullException.ThrowIfNull(topic);
        return topic.Received(message => message.Type == eventType && matches(message.Data)).Select(message => message.CloudEvent).ToList();
    }
}
