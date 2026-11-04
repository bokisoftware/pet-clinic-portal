using System.Text;
using System.Text.Json;
using Campaigns.Application.Campaigns;
using Campaigns.Application.IntegrationEvents;
using Campaigns.Contracts.Campaigns.Events;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace Campaigns.Application.Tests.Schemas;

public sealed class ContractTests
{
    private static readonly DateTimeOffset At = new(2026, 11, 2, 9, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Produced_message_events_match_the_envelope_and_data_schemas(bool withLink)
    {
        var data = new CampaignMessageData(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Title", "Body", withLink ? "/portal/x" : null);

        var message = CampaignEventFactory.Message(data, At);
        using var document = JsonDocument.Parse(message.Payload);

        ContractSchemas.Validate(ContractSchemas.Load("envelope.schema.json"), document.RootElement).IsValid.ShouldBeTrue(message.Payload);
        ContractSchemas.Validate(ContractSchemas.Load("campaign.message.v1.schema.json"), document.RootElement.GetProperty("data")).IsValid.ShouldBeTrue(message.Payload);
        document.RootElement.GetProperty("source").GetString().ShouldBe(CampaignEvents.Source);
        message.Topic.ShouldBe(CampaignEvents.Topic);
        message.MessageKey.ShouldBe(data.DeliveryId.ToString());
        message.EventType.ShouldBe(CampaignEvents.Message);
    }

    [Fact]
    public void Produced_sent_events_match_the_schemas()
    {
        var message = CampaignEventFactory.Sent(new CampaignSentData(Guid.NewGuid(), Guid.NewGuid(), 12), At);
        using var document = JsonDocument.Parse(message.Payload);

        ContractSchemas.Validate(ContractSchemas.Load("envelope.schema.json"), document.RootElement).IsValid.ShouldBeTrue(message.Payload);
        ContractSchemas.Validate(ContractSchemas.Load("campaign.sent.v1.schema.json"), document.RootElement.GetProperty("data")).IsValid.ShouldBeTrue(message.Payload);
    }

    [Theory]
    [InlineData("campaign.message.json", "campaign.message.v1.schema.json")]
    [InlineData("campaign.sent.json", "campaign.sent.v1.schema.json")]
    [InlineData("notification.read.json", "notification.read.v1.schema.json")]
    [InlineData("appointment.reminder.json", "appointment.reminder.v1.schema.json")]
    public void Examples_match_their_schemas(string example, string schema)
    {
        using var document = JsonDocument.Parse(ContractSchemas.ReadExample(example));

        ContractSchemas.Validate(ContractSchemas.Load("envelope.schema.json"), document.RootElement).IsValid.ShouldBeTrue();
        ContractSchemas.Validate(ContractSchemas.Load(schema), document.RootElement.GetProperty("data")).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void Consumed_examples_parse()
    {
        var read = CloudEventParser.ReadData<NotificationReadData>(Parse("notification.read.json"));
        var reminder = CloudEventParser.ReadData<AppointmentEventData>(Parse("appointment.reminder.json"));
        var confirmed = CloudEventParser.ReadData<AppointmentEventData>(Parse("appointment.completed.json"));
        var invoice = CloudEventParser.ReadData<InvoiceEventData>(Parse("invoice.issued.json"));

        read.DeliveryId.ShouldBe(Guid.Parse("3d000000-0000-4000-8000-000000000001"));
        reminder.ClinicTimezone.ShouldBe("Europe/Berlin");
        reminder.PetName.ShouldBe("Max");
        confirmed.ClinicName.ShouldBe("North Paws Veterinary Clinic");
        invoice.TotalCents.ShouldBe(6000);
        EventTypes.IsHandled(EventTypes.AppointmentConfirmed).ShouldBeTrue();
        EventTypes.IsHandled("petportal.appointment.completed.v1").ShouldBeFalse();
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("null")]
    [InlineData("""{"specversion":"0.3","id":"2a000000-0000-4000-8000-000000000001","source":"/petportal/api","type":"t","time":"2026-10-17T08:31:00Z","subject":"s","datacontenttype":"application/json","data":{}}""")]
    [InlineData("""{"specversion":"1.0","id":"2a000000-0000-4000-8000-000000000001","source":"/petportal/api","type":"t","time":"2026-10-17T08:31:00Z","subject":"s","datacontenttype":"application/json","data":[]}""")]
    public void Malformed_envelopes_are_rejected(string json)
    {
        Should.Throw<MalformedEventException>(() => CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(json)));
    }

    [Fact]
    public void Data_of_the_wrong_shape_is_malformed()
    {
        var envelope = CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(
            """{"specversion":"1.0","id":"2a000000-0000-4000-8000-000000000001","source":"/petportal/api","type":"t","time":"2026-10-17T08:31:00Z","subject":"s","datacontenttype":"application/json","data":{"deliveryId":"nope"}}"""));

        Should.Throw<MalformedEventException>(() => CloudEventParser.ReadData<NotificationReadData>(envelope));
    }

    private static CloudEventEnvelope Parse(string example) =>
        CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(ContractSchemas.ReadExample(example)));
}
