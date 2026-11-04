namespace PetPortal.BuildingBlocks.Infrastructure.Messaging;

public sealed record OutboxRelayResult(int Published, bool Failed, bool LockedByOther = false)
{
    public static readonly OutboxRelayResult Locked = new(0, false, true);
}
