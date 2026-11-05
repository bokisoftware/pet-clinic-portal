namespace PetPortal.Messaging.Kafka;

public sealed record MessagingTopology(IReadOnlyList<string> ConsumedTopics, string PublishedTopic, string RelayLockName);
