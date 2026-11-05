using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace PetPortal.Hosting.AspNetCore.OpenApi;

public sealed class ProblemDocumentTransformer : IOpenApiDocumentTransformer
{
    public const string ProblemSchema = "ProblemDetails";
    public const string FieldErrorSchema = "FieldError";

    public Task TransformAsync(OpenApiDocument document, OpenApiDocumentTransformerContext context, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(document);
        document.Components ??= new OpenApiComponents();
        var schemas = document.Components.Schemas ??= new Dictionary<string, IOpenApiSchema>();
        schemas.Remove("HttpValidationProblemDetails");
        schemas[FieldErrorSchema] = Object(
            ["path", "message"],
            new Dictionary<string, IOpenApiSchema> { ["path"] = Text(), ["message"] = Text() });
        schemas[ProblemSchema] = Object(
            ["type", "title", "status", "detail", "code"],
            new Dictionary<string, IOpenApiSchema>
            {
                ["type"] = Text(),
                ["title"] = Text(),
                ["status"] = new OpenApiSchema { Type = JsonSchemaType.Integer },
                ["detail"] = Text(),
                ["code"] = Text(),
                ["errors"] = new OpenApiSchema { Type = JsonSchemaType.Array, Items = new OpenApiSchemaReference(FieldErrorSchema, document) },
            });
        return Task.CompletedTask;
    }

    private static OpenApiSchema Text() => new() { Type = JsonSchemaType.String };

    private static OpenApiSchema Object(string[] required, Dictionary<string, IOpenApiSchema> properties) =>
        new() { Type = JsonSchemaType.Object, Required = new HashSet<string>(required), Properties = properties };
}
