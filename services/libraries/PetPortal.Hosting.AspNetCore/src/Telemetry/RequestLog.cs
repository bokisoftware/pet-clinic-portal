using System.Diagnostics;
using PetPortal.Hosting.AspNetCore.Endpoints;

namespace PetPortal.Hosting.AspNetCore.Telemetry;

public static partial class RequestLog
{
    public const string Category = "PetPortal.Request";
    public const string RequestIdHeader = "X-Request-Id";

    public static IApplicationBuilder UseRequestLog(this IApplicationBuilder app)
    {
        ArgumentNullException.ThrowIfNull(app);
        var logger = app.ApplicationServices.GetRequiredService<ILoggerFactory>().CreateLogger(Category);
        return app.Use(async (context, next) =>
        {
            var started = Stopwatch.GetTimestamp();
            try
            {
                await next(context);
            }
            finally
            {
                var path = context.Request.Path.Value ?? string.Empty;
                if (logger.IsEnabled(LogLevel.Information) && !path.EndsWith(HealthEndpoints.RootPath, StringComparison.Ordinal))
                {
                    var elapsedMs = Stopwatch.GetElapsedTime(started).TotalMilliseconds;
                    var requestId = context.Request.Headers[RequestIdHeader].ToString();
                    Completed(logger, context.Request.Method, path, context.Response.StatusCode, elapsedMs, requestId);
                }
            }
        });
    }

    [LoggerMessage(EventId = 1100, Level = LogLevel.Information, Message = "{Method} {Path} {Status} in {ElapsedMs:0.0} ms, request {RequestId}")]
    private static partial void Completed(ILogger logger, string method, string path, int status, double elapsedMs, string requestId);
}
