using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace PetPortal.Hosting.AspNetCore.OpenApi;

public sealed class JsonRequestBodyTransformer : IOpenApiOperationTransformer
{
    public const string JsonSuffixWildcard = "application/*+json";

    public Task TransformAsync(OpenApiOperation operation, OpenApiOperationTransformerContext context, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(operation);
        operation.RequestBody?.Content?.Remove(JsonSuffixWildcard);
        return Task.CompletedTask;
    }
}
