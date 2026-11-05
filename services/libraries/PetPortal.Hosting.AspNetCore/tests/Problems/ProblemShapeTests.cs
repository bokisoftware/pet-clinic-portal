using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PetPortal.Hosting.AspNetCore.Problems;

namespace PetPortal.Hosting.AspNetCore.Tests.Problems;

public sealed class ProblemShapeTests
{
    [Fact]
    public void A_problem_gets_the_status_phrase_as_title_and_a_code_for_its_status()
    {
        var problem = Problem.Of(StatusCodes.Status409Conflict, "Already sent.");
        problem.Extensions["traceId"] = "abc";

        ProblemShape.Apply(problem, StatusCodes.Status500InternalServerError);

        problem.Type.ShouldBe("about:blank");
        problem.Title.ShouldBe("Conflict");
        problem.Status.ShouldBe(StatusCodes.Status409Conflict);
        problem.Detail.ShouldBe("Already sent.");
        problem.Extensions.ShouldNotContainKey("traceId");
        problem.Extensions["code"].ShouldBe("CONFLICT");
    }

    [Fact]
    public void A_problem_without_status_or_detail_takes_them_from_the_response()
    {
        var problem = new ProblemDetails();

        ProblemShape.Apply(problem, 599);

        problem.Status.ShouldBe(599);
        problem.Title.ShouldBe("Error");
        problem.Detail.ShouldBe("Error");
        problem.Extensions["code"].ShouldBe("ERROR");
    }

    [Fact]
    public void Validation_errors_become_field_errors_and_the_first_message_is_the_detail()
    {
        var problem = Problem.Invalid(new Dictionary<string, string[]> { ["name"] = ["Required", "Too short"], ["email"] = ["Not an email"] });

        problem.Status.ShouldBe(StatusCodes.Status400BadRequest);
        problem.Detail.ShouldBe("Required");
        problem.Extensions["errors"].ShouldBe(new List<FieldError> { new("name", "Required"), new("name", "Too short"), new("email", "Not an email") });
        Problem.Invalid(new Dictionary<string, string[]>()).Detail.ShouldBe("The request is not valid.");
    }

    [Theory]
    [InlineData(StatusCodes.Status400BadRequest, "VALIDATION_ERROR")]
    [InlineData(StatusCodes.Status401Unauthorized, "UNAUTHORIZED")]
    [InlineData(StatusCodes.Status403Forbidden, "FORBIDDEN")]
    [InlineData(StatusCodes.Status404NotFound, "NOT_FOUND")]
    [InlineData(StatusCodes.Status405MethodNotAllowed, "METHOD_NOT_ALLOWED")]
    [InlineData(StatusCodes.Status413PayloadTooLarge, "PAYLOAD_TOO_LARGE")]
    [InlineData(StatusCodes.Status415UnsupportedMediaType, "UNSUPPORTED_MEDIA_TYPE")]
    [InlineData(StatusCodes.Status422UnprocessableEntity, "UNPROCESSABLE")]
    [InlineData(StatusCodes.Status429TooManyRequests, "RATE_LIMITED")]
    [InlineData(StatusCodes.Status500InternalServerError, "INTERNAL_ERROR")]
    [InlineData(StatusCodes.Status502BadGateway, "UPSTREAM_ERROR")]
    [InlineData(StatusCodes.Status503ServiceUnavailable, "SERVICE_UNAVAILABLE")]
    public void Every_status_has_the_code_the_other_services_use(int status, string code)
    {
        Problem.CodeFor(status).ShouldBe(code);
    }
}
