using PetPortal.Primitives;
namespace Billing.Core.Models;

public sealed record Caller(Guid UserId, CallerRole Role, Guid? ClinicId, string? DemoSession = null, bool IsManager = false)
{
    public bool IsDemoAdmin => Role == CallerRole.Admin && DemoSession is not null;

    public bool SeesEveryClinic => Role == CallerRole.Service || (Role == CallerRole.Admin && DemoSession is null);
}
