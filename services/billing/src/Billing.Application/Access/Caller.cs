namespace Billing.Application.Access;

public sealed record Caller(Guid UserId, CallerRole Role, Guid? ClinicId, string? DemoSession = null)
{
    public bool IsDemoAdmin => Role == CallerRole.Admin && DemoSession is not null;

    public bool SeesEveryClinic => Role == CallerRole.Service || (Role == CallerRole.Admin && DemoSession is null);
}
