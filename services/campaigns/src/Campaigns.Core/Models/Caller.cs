using PetPortal.Primitives;
namespace Campaigns.Core.Models;

public sealed record Caller(Guid UserId, CallerRole Role, Guid? ClinicId, string? DemoSession = null);
