using System.Text;
using System.Text.Json;
using PetPortal.BuildingBlocks.Application.IntegrationEvents;

namespace PetPortal.BuildingBlocks.Application.Tests.IntegrationEvents;

public sealed class CloudEventParserTests
{
    private static readonly Guid EventId = Guid.Parse("0f8e2c1a-3b4d-4e5f-8a9b-0c1d2e3f4a5b");

    private sealed record Sample(Guid ItemId, string Name);

    private static byte[] Envelope(string specVersion = "1.0", string data = """{"itemId":"6c8f0b52-1d1e-4a6f-9f3a-2b5c7d9e1f00","name":"Max"}""") =>
        Encoding.UTF8.GetBytes($$"""
            {"specversion":"{{specVersion}}","id":"{{EventId}}","source":"/petportal/tests","type":"petportal.test.happened.v1",
             "time":"2026-11-04T10:00:00Z","datacontenttype":"application/json","subject":"s","data":{{data}}}
            """);

    [Fact]
    public void A_valid_envelope_and_its_data_are_read()
    {
        var envelope = CloudEventParser.ParseEnvelope(Envelope());

        envelope.Id.ShouldBe(EventId);
        envelope.Type.ShouldBe("petportal.test.happened.v1");
        CloudEventParser.ReadData<Sample>(envelope).Name.ShouldBe("Max");
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("{}")]
    public void Garbage_is_reported_as_malformed(string payload) =>
        Should.Throw<MalformedEventException>(() => CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(payload)));

    [Fact]
    public void Another_spec_version_is_malformed() =>
        Should.Throw<MalformedEventException>(() => CloudEventParser.ParseEnvelope(Envelope(specVersion: "0.3")));

    [Fact]
    public void Outgoing_events_put_the_envelope_fields_first()
    {
        var outgoing = new OutgoingCloudEvent<Sample>(EventId, "petportal.test.happened.v1", DateTimeOffset.UnixEpoch, "s", new Sample(Guid.Empty, "Max"), "/petportal/tests");

        var json = JsonSerializer.Serialize(outgoing, EventJson.Options);

        json.ShouldStartWith("""{"specversion":"1.0","source":"/petportal/tests","datacontenttype":"application/json","id":""");
        CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes(json)).Source.ShouldBe("/petportal/tests");
    }

    [Theory]
    [InlineData("null")]
    [InlineData("[1]")]
    public void An_empty_message_or_non_object_data_is_malformed(string data)
    {
        Should.Throw<MalformedEventException>(() => CloudEventParser.ParseEnvelope(Encoding.UTF8.GetBytes("null")));
        Should.Throw<MalformedEventException>(() => CloudEventParser.ParseEnvelope(Envelope(data: data)));
    }

    [Fact]
    public void Data_of_the_wrong_shape_is_malformed()
    {
        var envelope = CloudEventParser.ParseEnvelope(Envelope(data: """{"itemId":"not-a-guid","name":"Max"}"""));

        Should.Throw<MalformedEventException>(() => CloudEventParser.ReadData<Sample>(envelope))
            .InnerException.ShouldBeOfType<JsonException>();
    }

    [Fact]
    public void The_exception_keeps_its_message_and_cause()
    {
        var cause = new InvalidOperationException("inner");

        new MalformedEventException().Message.ShouldNotBeNullOrEmpty();
        new MalformedEventException("bad").Message.ShouldBe("bad");
        new MalformedEventException("bad", cause).InnerException.ShouldBe(cause);
    }
}
