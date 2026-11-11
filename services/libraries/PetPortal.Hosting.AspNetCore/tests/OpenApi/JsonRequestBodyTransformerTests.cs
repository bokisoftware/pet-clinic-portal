using Microsoft.OpenApi;
using PetPortal.Hosting.AspNetCore.OpenApi;

namespace PetPortal.Hosting.AspNetCore.Tests.OpenApi;

public sealed class JsonRequestBodyTransformerTests
{
    [Fact]
    public async Task The_wildcard_json_media_type_leaves_the_request_body()
    {
        var operation = new OpenApiOperation
        {
            RequestBody = new OpenApiRequestBody
            {
                Content = new Dictionary<string, OpenApiMediaType>
                {
                    ["application/json"] = new(),
                    [JsonRequestBodyTransformer.JsonSuffixWildcard] = new(),
                },
            },
        };

        await new JsonRequestBodyTransformer().TransformAsync(operation, null!, CancellationToken.None);
        await new JsonRequestBodyTransformer().TransformAsync(new OpenApiOperation(), null!, CancellationToken.None);

        operation.RequestBody.Content.ShouldNotBeNull().Keys.ShouldBe(["application/json"]);
    }
}
