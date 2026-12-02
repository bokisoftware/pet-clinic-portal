namespace Campaigns.Core.Exceptions;

public sealed class EmptyAudienceException : Exception
{
    public EmptyAudienceException()
    {
    }

    public EmptyAudienceException(string message)
        : base(message)
    {
    }

    public EmptyAudienceException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}
