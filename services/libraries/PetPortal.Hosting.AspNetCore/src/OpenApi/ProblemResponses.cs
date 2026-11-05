
namespace PetPortal.Hosting.AspNetCore.OpenApi;

public static class ProblemResponses
{
    public static TBuilder ProducesProblems<TBuilder>(this TBuilder builder, params int[] statuses)
        where TBuilder : IEndpointConventionBuilder
    {
        foreach (var status in statuses.Prepend(StatusCodes.Status400BadRequest).Distinct())
        {
            builder.ProducesProblem(status);
        }

        return builder;
    }
}
