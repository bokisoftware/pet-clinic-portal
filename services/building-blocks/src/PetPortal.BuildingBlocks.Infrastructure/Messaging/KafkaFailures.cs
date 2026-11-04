using Confluent.Kafka;

namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public static class KafkaFailures
{
    private static readonly HashSet<ErrorCode> TransientCodes =
    [
        ErrorCode.Local_MsgTimedOut,
        ErrorCode.Local_TimedOut,
        ErrorCode.Local_Transport,
        ErrorCode.Local_AllBrokersDown,
        ErrorCode.Local_QueueFull,
        ErrorCode.Local_UnknownTopic,
        ErrorCode.Local_UnknownPartition,
        ErrorCode.UnknownTopicOrPart,
        ErrorCode.LeaderNotAvailable,
        ErrorCode.NotLeaderForPartition,
        ErrorCode.RequestTimedOut,
        ErrorCode.NetworkException,
        ErrorCode.NotEnoughReplicas,
        ErrorCode.NotEnoughReplicasAfterAppend,
        ErrorCode.NotCoordinatorForGroup,
        ErrorCode.BrokerNotAvailable,
    ];

    public static bool IsTransient(Exception exception) =>
        exception is KafkaException kafka && !kafka.Error.IsFatal && TransientCodes.Contains(kafka.Error.Code);
}
