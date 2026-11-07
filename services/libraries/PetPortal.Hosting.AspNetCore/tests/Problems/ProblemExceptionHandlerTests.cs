using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PetPortal.Hosting.AspNetCore.Problems;

namespace PetPortal.Hosting.AspNetCore.Tests.Problems;

public sealed class ProblemExceptionHandlerTests
{
    [Fact]
    public async Task A_mapped_exception_is_written_as_problem_details_with_its_status()
    {
        var writer = new RecordingProblemDetailsService();
        var context = new DefaultHttpContext();

        var handled = await new TeapotHandler(writer).TryHandleAsync(context, new InvalidOperationException(), CancellationToken.None);

        handled.ShouldBeTrue();
        context.Response.StatusCode.ShouldBe(StatusCodes.Status418ImATeapot);
        writer.Written.ShouldNotBeNull().ProblemDetails.Detail.ShouldBe("teapot");
    }

    [Fact]
    public async Task An_unmapped_exception_is_left_to_the_default_handler()
    {
        var writer = new RecordingProblemDetailsService();

        var handled = await new TeapotHandler(writer).TryHandleAsync(new DefaultHttpContext(), new ArgumentException(), CancellationToken.None);

        handled.ShouldBeFalse();
        writer.Written.ShouldBeNull();
    }

    private sealed class TeapotHandler(IProblemDetailsService problemDetails) : ProblemExceptionHandler(problemDetails)
    {
        protected override ProblemDetails? Map(Exception exception) =>
            exception is InvalidOperationException ? Problem.Of(StatusCodes.Status418ImATeapot, "teapot") : null;
    }

    private sealed class RecordingProblemDetailsService : IProblemDetailsService
    {
        public ProblemDetailsContext? Written { get; private set; }

        public ValueTask WriteAsync(ProblemDetailsContext context)
        {
            Written = context;
            return ValueTask.CompletedTask;
        }

        public ValueTask<bool> TryWriteAsync(ProblemDetailsContext context)
        {
            Written = context;
            return ValueTask.FromResult(true);
        }
    }
}
