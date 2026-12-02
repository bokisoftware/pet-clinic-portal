namespace PetPortal.Primitives.Tests;

public sealed class PrimitivesTests
{
    [Fact]
    public void A_validation_exception_carries_its_field_errors()
    {
        var single = new DomainValidationException("name", "Name is required.");
        var several = new DomainValidationException(new Dictionary<string, string[]> { ["a"] = ["x"], ["b"] = ["y"] });

        single.Errors["name"].ShouldBe(["Name is required."]);
        several.Errors.Count.ShouldBe(2);
        new DomainValidationException().Errors.ShouldBeEmpty();
        new DomainValidationException("wrapped", new InvalidOperationException()).Errors.ShouldBeEmpty();
    }

    [Fact]
    public void Rule_and_not_found_exceptions_keep_their_message()
    {
        new DomainRuleException("A paid invoice cannot be voided.").Message.ShouldBe("A paid invoice cannot be voided.");
        new ResourceNotFoundException("Invoice 7 was not found.").Message.ShouldBe("Invoice 7 was not found.");
        new ResourceNotFoundException("outer", new InvalidOperationException("inner")).InnerException!.Message.ShouldBe("inner");
        Enum.GetNames<CallerRole>().ShouldContain(nameof(CallerRole.Service));
    }
}
