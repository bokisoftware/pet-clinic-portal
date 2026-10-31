namespace Billing.Api.Application.Access;

public sealed record Caller(Guid UserId, CallerRole Role, Guid? ClinicId)
{
    public bool SeesEveryClinic => Role is CallerRole.Admin or CallerRole.Service;
}
