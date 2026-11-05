using System.Text.Json;
using PetPortal.Hosting.AspNetCore.Json;

namespace PetPortal.Hosting.AspNetCore.Tests.Json;

public sealed class ServiceJsonTests
{
    private sealed record Sample(int Count, Shade Shade);

    private enum Shade
    {
        DeepTeal,
    }

    [Fact]
    public void Names_are_camel_case_and_enums_are_strings()
    {
        var options = new JsonSerializerOptions();
        ServiceJson.Apply(options);

        JsonSerializer.Serialize(new Sample(3, Shade.DeepTeal), options).ShouldBe("""{"count":3,"shade":"deepTeal"}""");
    }

    [Fact]
    public void Numbers_written_as_strings_are_refused()
    {
        var options = new JsonSerializerOptions();
        ServiceJson.Apply(options);

        Should.Throw<JsonException>(() => JsonSerializer.Deserialize<Sample>("""{"count":"3","shade":"deepTeal"}""", options));
    }
}
