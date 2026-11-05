
namespace PetPortal.Hosting.AspNetCore.OpenApi;

public static class ProblemResponses
{
    public static TBuilder ProducesProblems<TBuilder>(this TBuilder builder, params int[] statuses)
        where TBuilder : IEndpointConventionBuilder
    {
        builder.ProducesValidationProblem();
        foreach (var status in statuses)
        {
            builder.ProducesProblem(status);
        }

        return builder;
    }
}
