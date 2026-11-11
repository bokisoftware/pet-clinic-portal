using Billing.Api.Routing;
using Billing.Contracts.Invoices;
using Microsoft.AspNetCore.OpenApi;
using PetPortal.Hosting.AspNetCore.OpenApi;

namespace Billing.Api.OpenApi;

public static class BillingOpenApi
{
    public static IServiceCollection AddBillingOpenApi(this IServiceCollection services)
    {
        var statusEnum = QueryEnumTransformer.Uses("status", nameof(InvoiceStatus));
        return services.Configure<OpenApiOptions>(ServiceOpenApi.DocumentName, options => options.AddOperationTransformer(
            (operation, context, cancellationToken) => operation.OperationId == OperationNames.ListInvoices
                ? statusEnum(operation, context, cancellationToken)
                : Task.CompletedTask));
    }
}
