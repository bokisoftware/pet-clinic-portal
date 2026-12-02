using Campaigns.Core.Models;
using Campaigns.Core.Services;
using Microsoft.Extensions.DependencyInjection;

namespace Campaigns.Core.Tests.Models;

public sealed class DemoSeedPlanTests
{
    private const string Plan = """
        {"clinics":[{"clinicId":"00000000-0000-4000-8000-000100000001","createdBy":"00000000-0000-4000-8000-000200000002","campaigns":[
          {"name":"Dental health month","subject":"Free dental check","body":"Teeth matter.","ctaLabel":"Book","ctaUrl":"/portal/north-paws/appointments/new",
           "audience":{"species":["cat","dog"]},"inApp":true,"email":true,"state":"sent","daysAgo":9,
           "engagement":{"emailOpened":0.5,"emailClicked":0.2,"inAppRead":0.6,"inAppClicked":0.2,"unsubscribed":1}},
          {"name":"Vaccinations due","subject":"Due soon","body":"Book.","audience":{"vaccinationDue":true},"inApp":true,"email":false,"state":"scheduled","daysAhead":4}]}]}
        """;

    [Fact]
    public void Parses_the_plan_seedgen_writes()
    {
        var plan = DemoSeedPlan.Parse(Plan);
        var clinic = plan.Clinics.ShouldHaveSingleItem();
        clinic.ClinicId.ShouldBe(Guid.Parse("00000000-0000-4000-8000-000100000001"));
        clinic.Campaigns.Count.ShouldBe(2);
        var sent = clinic.Campaigns[0];
        sent.State.ShouldBe(DemoSeedCampaign.Sent);
        sent.DaysAgo.ShouldBe(9);
        sent.Engagement!.Unsubscribed.ShouldBe(1);
        sent.Content().Audience.Species.ShouldBe(["dog", "cat"]);
        var scheduled = clinic.Campaigns[1];
        scheduled.DaysAhead.ShouldBe(4);
        scheduled.Engagement.ShouldBeNull();
        scheduled.Content().Email.ShouldBeFalse();
        scheduled.Content().Audience.VaccinationDue.ShouldBe(true);
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("{}")]
    [InlineData("null")]
    public void Rejects_a_broken_plan(string json)
    {
        Should.Throw<FormatException>(() => DemoSeedPlan.Parse(json));
    }

    [Theory]
    [InlineData(10, 0.5, 5)]
    [InlineData(7, 0.2, 1)]
    [InlineData(3, 1.5, 3)]
    [InlineData(4, -1, 0)]
    public void Shares_round_down(int count, double share, int expected)
    {
        DemoSeedEngagement.Share(count, share).ShouldBe(expected);
    }

    [Fact]
    public void The_command_runs_only_with_its_argument_and_hides_it_from_the_host()
    {
        DemoSeedCommand.IsRequested(["--seed-demo"]).ShouldBeTrue();
        DemoSeedCommand.IsRequested(["--health"]).ShouldBeFalse();
        DemoSeedCommand.HostArguments(["--urls", "http://+:8080", "--seed-demo"]).ShouldBe(["--urls", "http://+:8080"]);
    }

    [Fact]
    public async Task The_command_refuses_a_broken_plan_without_touching_the_database()
    {
        await using var services = new ServiceCollection().BuildServiceProvider();
        using var output = new StringWriter();
        var exit = await DemoSeedCommand.RunAsync(services, new StringReader("[1,"), output, CancellationToken.None);
        exit.ShouldBe(2);
        output.ToString().ShouldContain("not valid JSON");
    }

    [Fact]
    public void A_fixed_clock_always_answers_the_same_time()
    {
        var at = new DateTimeOffset(2026, 11, 3, 9, 0, 0, TimeSpan.Zero);
        new FixedTimeProvider(at).GetUtcNow().ShouldBe(at);
    }
}
