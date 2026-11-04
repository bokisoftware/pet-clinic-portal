using System.Text.Json;
using Billing.Application.Scheduling;

namespace Billing.Application.Tests.Scheduling;

public sealed class DemoPaymentPlanTests : IDisposable
{
    private readonly string _path = Path.Combine(Path.GetTempPath(), $"demo-billing-{Guid.NewGuid():N}.json");

    public void Dispose() => File.Delete(_path);

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    public void No_path_means_an_empty_plan(string? path)
    {
        DemoPaymentPlan.Load(path).UnpaidAppointmentIds.ShouldBeEmpty();
        DemoPaymentPlan.CanLoad(path).ShouldBeTrue();
    }

    [Fact]
    public void Loads_the_unpaid_appointment_ids_and_ignores_other_properties()
    {
        var first = Guid.NewGuid();
        var second = Guid.NewGuid();
        File.WriteAllText(_path, $$"""{"unpaidAppointmentIds": ["{{first}}", "{{second}}", "{{first}}"], "note": "x"}""");

        var plan = DemoPaymentPlan.Load(_path);

        plan.UnpaidAppointmentIds.Count.ShouldBe(2);
        plan.UnpaidAppointmentIds.ShouldContain(first);
        plan.UnpaidAppointmentIds.ShouldContain(second);
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("null")]
    [InlineData("{}")]
    [InlineData("""{"unpaidAppointmentIds": ["nope"]}""")]
    public void Invalid_documents_fail(string content)
    {
        File.WriteAllText(_path, content);

        Should.Throw<JsonException>(() => DemoPaymentPlan.Load(_path));
        DemoPaymentPlan.CanLoad(_path).ShouldBeFalse();
    }

    [Fact]
    public void A_missing_file_cannot_be_loaded()
    {
        DemoPaymentPlan.CanLoad(_path).ShouldBeFalse();
    }
}
