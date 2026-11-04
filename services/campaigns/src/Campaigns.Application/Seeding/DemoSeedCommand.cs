using Microsoft.Extensions.DependencyInjection;

namespace Campaigns.Application.Seeding;

public static class DemoSeedCommand
{
    public const string Argument = "--seed-demo";

    public static bool IsRequested(IReadOnlyCollection<string> args) => args.Contains(Argument, StringComparer.Ordinal);

    public static string[] HostArguments(IEnumerable<string> args) => args.Where(arg => arg != Argument).ToArray();

    public static async Task<int> RunAsync(IServiceProvider services, TextReader input, TextWriter output, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(input);
        ArgumentNullException.ThrowIfNull(output);
        DemoSeedPlan plan;
        try
        {
            plan = DemoSeedPlan.Parse(await input.ReadToEndAsync(cancellationToken));
        }
        catch (FormatException exception)
        {
            await output.WriteLineAsync(exception.Message);
            return 2;
        }

        await using var scope = services.CreateAsyncScope();
        var result = await scope.ServiceProvider.GetRequiredService<DemoSeeder>().SeedAsync(plan, cancellationToken);
        await output.WriteLineAsync(
            $"Seeded {result.Campaigns} campaigns for {result.Clinics} clinics ({result.Skipped} already had campaigns), {result.Emails} emails sent.");
        return 0;
    }
}
