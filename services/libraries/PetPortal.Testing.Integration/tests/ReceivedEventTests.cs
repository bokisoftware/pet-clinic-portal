using System.Text.Json;

namespace PetPortal.Testing.Integration.Tests;

public sealed class ReceivedEventTests
{
    [Fact]
    public void A_received_event_exposes_its_type_subject_and_data()
    {
        using var document = JsonDocument.Parse("""{"type":"petportal.invoice.issued.v1","subject":"42","data":{"total":10}}""");

        var received = new ReceivedEvent(document.RootElement.Clone(), "00-trace");

        received.Type.ShouldBe("petportal.invoice.issued.v1");
        received.Subject.ShouldBe("42");
        received.Data.GetProperty("total").GetInt32().ShouldBe(10);
        received.Traceparent.ShouldBe("00-trace");
    }
}
