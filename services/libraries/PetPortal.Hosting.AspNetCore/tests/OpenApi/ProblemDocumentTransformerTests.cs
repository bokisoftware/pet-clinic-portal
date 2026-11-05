using Microsoft.OpenApi;
using PetPortal.Hosting.AspNetCore.OpenApi;

namespace PetPortal.Hosting.AspNetCore.Tests.OpenApi;

public sealed class ProblemDocumentTransformerTests
{
    [Fact]
    public async Task The_document_describes_problems_the_way_every_service_sends_them()
    {
        var document = new OpenApiDocument();
        document.AddComponent("HttpValidationProblemDetails", new OpenApiSchema());

        await new ProblemDocumentTransformer().TransformAsync(document, null!, CancellationToken.None);

        var schemas = document.Components.ShouldNotBeNull().Schemas.ShouldNotBeNull();
        schemas.ShouldNotContainKey("HttpValidationProblemDetails");
        var problem = schemas["ProblemDetails"];
        problem.Required.ShouldBe(["type", "title", "status", "detail", "code"], ignoreOrder: true);
        problem.Properties.ShouldNotBeNull().Keys.ShouldBe(["type", "title", "status", "detail", "code", "errors"]);
        problem.Properties["status"].Type.ShouldBe(JsonSchemaType.Integer);
        problem.Properties["errors"].Items.ShouldBeOfType<OpenApiSchemaReference>().Reference.Id.ShouldBe("FieldError");
        schemas["FieldError"].Required.ShouldBe(["path", "message"], ignoreOrder: true);
    }
}
