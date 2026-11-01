namespace Billing.Api.Application.Access;

public sealed class ResourceNotFoundException : Exception
{
    public ResourceNotFoundException()
    {
    }

    public ResourceNotFoundException(string message)
        : base(message)
    {
    }

    public ResourceNotFoundException(string message, Exception innerException)
        : base(message, innerException)
    {
    }

    public static ResourceNotFoundException Invoice(Guid invoiceId) => new($"Invoice {invoiceId} was not found.");
}
