using System.Globalization;

namespace Campaigns.Api.Infrastructure.Hosting;

public static class HealthProbe
{
    public const string Argument = "--health";
    public const int DefaultPort = 8080;
    public static readonly TimeSpan Timeout = TimeSpan.FromSeconds(4);

    public static bool IsRequested(IReadOnlyCollection<string> args) => args.Contains(Argument, StringComparer.Ordinal);

    public static Uri TargetFor(string? httpPorts)
    {
        var firstPort = httpPorts?.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .FirstOrDefault();
        var port = int.TryParse(firstPort, NumberStyles.None, CultureInfo.InvariantCulture, out var parsed) ? parsed : DefaultPort;
        return new Uri($"http://127.0.0.1:{port.ToString(CultureInfo.InvariantCulture)}/health");
    }

    public static async Task<int> RunAsync(Uri target, HttpMessageHandler? handler = null)
    {
        using var client = handler is null ? new HttpClient() : new HttpClient(handler, disposeHandler: false);
        client.Timeout = Timeout;
        try
        {
            using var response = await client.GetAsync(target);
            return response.IsSuccessStatusCode ? 0 : 1;
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException)
        {
            return 1;
        }
    }
}
