using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;

namespace PetPortal.Hosting.AspNetCore.Problems;

public static class ProblemShape
{
    public const string BlankType = "about:blank";

    public static IServiceCollection AddServiceProblemDetails(this IServiceCollection services) =>
        services.AddProblemDetails(options => options.CustomizeProblemDetails = context => Apply(context.ProblemDetails, context.HttpContext.Response.StatusCode));

    public static void Apply(ProblemDetails problem, int responseStatus)
    {
        ArgumentNullException.ThrowIfNull(problem);
        var status = problem.Status ?? responseStatus;
        var phrase = ReasonPhrases.GetReasonPhrase(status);
        problem.Status = status;
        problem.Type = BlankType;
        problem.Title = phrase.Length > 0 ? phrase : "Error";
        problem.Detail ??= problem.Title;
        problem.Extensions.Remove("traceId");
        problem.Extensions.TryAdd(Problem.CodeKey, Problem.CodeFor(status));
    }
}
