using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace PetPortal.BuildingBlocks.Api.OpenApi;

public static class QueryEnumTransformer
{
    public static Func<OpenApiOperation, OpenApiOperationTransformerContext, CancellationToken, Task> Uses(string parameter, string schema) =>
        (operation, context, _) =>
        {
            var target = operation.Parameters?.OfType<OpenApiParameter>().FirstOrDefault(candidate => candidate.Name == parameter);
            if (target is not null)
            {
                target.Schema = new OpenApiSchemaReference(schema, context.Document);
            }

            return Task.CompletedTask;
        };
}
