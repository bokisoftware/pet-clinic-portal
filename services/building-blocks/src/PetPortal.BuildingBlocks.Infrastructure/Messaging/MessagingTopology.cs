namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public sealed record MessagingTopology(IReadOnlyList<string> ConsumedTopics, string PublishedTopic, string RelayLockName);
