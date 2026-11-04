using System.Collections.Concurrent;
using System.Text.Json;
using Campaigns.Application.Tests.Support;
using Json.Schema;

namespace Campaigns.Application.Tests.Schemas;

internal static class ContractSchemas
{
    private static readonly ConcurrentDictionary<string, Lazy<JsonSchema>> Schemas = new(StringComparer.Ordinal);

    public static JsonSchema Load(string fileName) =>
        Schemas.GetOrAdd(
            fileName,
            name => new Lazy<JsonSchema>(() => JsonSchema.FromText(File.ReadAllText(Path.Combine(RepositoryPaths.ContractEventsDirectory, name))))).Value;

    public static EvaluationResults Validate(JsonSchema schema, JsonElement instance) =>
        schema.Evaluate(instance, new EvaluationOptions { RequireFormatValidation = true, OutputFormat = OutputFormat.List });

    public static string ReadExample(string fileName) =>
        File.ReadAllText(Path.Combine(RepositoryPaths.ContractEventsDirectory, "examples", fileName));
}
