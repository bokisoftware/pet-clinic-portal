using PetPortal.BuildingBlocks.Application.Outbox;
namespace Campaigns.Application.Outbox;

public interface IOutboxRepository
{
    void Add(OutboxMessage message);
}
