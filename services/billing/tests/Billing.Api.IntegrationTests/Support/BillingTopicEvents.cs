using System.Text.Json;

namespace Billing.Api.IntegrationTests.Support;

public static class BillingTopicEvents
{
    public static async Task<JsonElement> WaitForAsync(this TopicListener topic, Guid invoiceId, string eventType) =>
        (await topic.WaitForMessageAsync(invoiceId, eventType)).CloudEvent;

    public static Task<ReceivedEvent> WaitForMessageAsync(this TopicListener topic, Guid invoiceId, string eventType)
    {
        ArgumentNullException.ThrowIfNull(topic);
        return topic.WaitForAsync(message => message.Subject == invoiceId.ToString() && message.Type == eventType);
    }
}
