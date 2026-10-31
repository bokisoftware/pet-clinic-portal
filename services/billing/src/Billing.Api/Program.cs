using Billing.Api.Application;
using Billing.Api.Http;
using Billing.Api.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(options =>
{
    options.IncludeScopes = true;
    options.UseUtcTimestamp = true;
    options.TimestampFormat = "yyyy-MM-ddTHH:mm:ss.fffZ";
});

builder.Services
    .AddBillingApplication(builder.Configuration)
    .AddBillingInfrastructure(builder.Configuration)
    .AddBillingHttp(builder.Configuration);

var app = builder.Build();
app.UseBillingHttp();
await app.RunAsync();

public partial class Program;
