using System.Text.Json;
using Billing.Application.Tests.Support;
using Json.Schema;

namespace Billing.Application.Tests.Schemas;

internal static class ContractSchemas
{
    private static readonly Lazy<JsonSchema> LazyEnvelope = new(() => Load("envelope.schema.json"));
    private static readonly Lazy<JsonSchema> LazyInvoice = new(() => Load("invoice.v1.schema.json"));
    private static readonly Lazy<JsonSchema> LazyAppointment = new(() => Load("appointment.v1.schema.json"));
    private static readonly Lazy<JsonSchema> LazyRecord = new(() => Load("record.created.v1.schema.json"));

    public static JsonSchema Envelope => LazyEnvelope.Value;

    public static JsonSchema Invoice => LazyInvoice.Value;

    public static JsonSchema Appointment => LazyAppointment.Value;

    public static JsonSchema Record => LazyRecord.Value;

    public static EvaluationResults Validate(JsonSchema schema, JsonElement instance) =>
        schema.Evaluate(instance, new EvaluationOptions { RequireFormatValidation = true, OutputFormat = OutputFormat.List });

    public static string ReadExample(string fileName) =>
        File.ReadAllText(Path.Combine(RepositoryPaths.ContractEventsDirectory, "examples", fileName));

    private static JsonSchema Load(string fileName) =>
        JsonSchema.FromText(File.ReadAllText(Path.Combine(RepositoryPaths.ContractEventsDirectory, fileName)));
}
