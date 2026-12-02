using Campaigns.Core.Interfaces;
using PetPortal.Messaging.Abstractions.Outbox;

namespace Campaigns.Infrastructure.Data.Repositories;

internal sealed class EfOutboxRepository(CampaignsDbContext db) : IOutboxRepository
{
    public void Add(OutboxMessage message) => db.OutboxMessages.Add(message);
}
