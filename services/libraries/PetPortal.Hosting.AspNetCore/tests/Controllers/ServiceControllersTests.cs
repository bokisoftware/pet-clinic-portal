using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using PetPortal.Hosting.AspNetCore.Controllers;
using PetPortal.Hosting.AspNetCore.Problems;

namespace PetPortal.Hosting.AspNetCore.Tests.Controllers;

public sealed class ServiceControllersTests
{
    [Fact]
    public void A_binding_error_becomes_a_validation_problem_with_its_message()
    {
        var modelState = new ModelStateDictionary();
        modelState.AddModelError("petId", "The value 'x' is not valid.");
        modelState.AddModelError("page", string.Empty);

        var result = ServiceControllers.InvalidRequestResult(modelState);

        result.StatusCode.ShouldBe(StatusCodes.Status400BadRequest);
        result.ContentTypes.Single().ShouldBe("application/problem+json");
        var problem = result.Value.ShouldBeOfType<ProblemDetails>();
        problem.Status.ShouldBe(StatusCodes.Status400BadRequest);
        problem.Type.ShouldBe(ProblemShape.BlankType);
        problem.Title.ShouldBe("Bad Request");
        problem.Detail.ShouldBe("The value 'x' is not valid.");
        problem.Extensions[Problem.CodeKey].ShouldBe("VALIDATION_ERROR");
    }

    [Fact]
    public void A_model_state_without_a_message_gets_the_general_detail()
    {
        var modelState = new ModelStateDictionary();
        modelState.AddModelError("body", string.Empty);

        var problem = ServiceControllers.InvalidRequestResult(modelState).Value.ShouldBeOfType<ProblemDetails>();

        problem.Detail.ShouldBe(ServiceControllers.InvalidRequest);
    }
}
