using Campaigns.Application.Outbox;
using PetPortal.BuildingBlocks.Application.Outbox;

namespace Campaigns.Infrastructure.Persistence.Repositories;

internal sealed class EfOutboxRepository(CampaignsDbContext db) : IOutboxRepository
{
    public void Add(OutboxMessage message) => db.OutboxMessages.Add(message);
}
