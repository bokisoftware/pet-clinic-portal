using Campaigns.Contracts.Campaigns;
using Campaigns.Domain.Campaigns;

namespace Campaigns.Api.Tests.Contracts;

public sealed class CampaignLimitsTests
{
    [Fact]
    public void The_published_limits_are_the_limits_the_domain_enforces()
    {
        CampaignLimits.Name.ShouldBe(CampaignContent.MaxNameLength);
        CampaignLimits.Subject.ShouldBe(CampaignContent.MaxSubjectLength);
        CampaignLimits.Body.ShouldBe(CampaignContent.MaxBodyLength);
        CampaignLimits.CtaLabel.ShouldBe(CampaignContent.MaxCtaLabelLength);
        CampaignLimits.CtaUrl.ShouldBe(CampaignContent.MaxCtaUrlLength);
        CampaignLimits.NoVisitForMonths.ShouldBe(Campaigns.Domain.Campaigns.AudienceFilter.MaxNoVisitForMonths);
    }
}
