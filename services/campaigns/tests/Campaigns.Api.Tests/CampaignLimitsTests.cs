using Campaigns.Core.Constants;
using Campaigns.Core.Entities;

namespace Campaigns.Api.Tests;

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
        CampaignLimits.NoVisitForMonths.ShouldBe(Campaigns.Core.Entities.AudienceFilter.MaxNoVisitForMonths);
    }
}
