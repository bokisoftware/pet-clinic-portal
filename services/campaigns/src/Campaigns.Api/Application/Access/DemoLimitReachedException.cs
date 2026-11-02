namespace Campaigns.Api.Application.Access;

public sealed class DemoLimitReachedException : Exception
{
    public DemoLimitReachedException()
    {
    }

    public DemoLimitReachedException(string message)
        : base(message)
    {
    }

    public DemoLimitReachedException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}
