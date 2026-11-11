namespace PetPortal.Hosting.AspNetCore.OpenApi;

public static class ServiceOpenApi
{
    public const string DocumentName = "v1";

    public static IServiceCollection AddServiceOpenApi(this IServiceCollection services, string title) =>
        services.AddOpenApi(DocumentName, options =>
        {
            options.AddDocumentTransformer((document, _, _) =>
            {
                document.Info.Title = title;
                document.Info.Version = "v1";
                return Task.CompletedTask;
            });
            options.AddDocumentTransformer<BearerSecurityTransformer>();
            options.AddDocumentTransformer<ProblemDocumentTransformer>();
        });
}
