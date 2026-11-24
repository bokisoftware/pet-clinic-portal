using System.Net;
using Billing.Api.IntegrationTests.Support;
using Billing.Application.Persistence;
using Billing.Contracts.Invoices;
using Billing.Contracts.Invoices.Events;
using Billing.Contracts.PriceLists;
using Billing.Domain.PriceLists;
using Microsoft.Extensions.DependencyInjection;

namespace Billing.Api.IntegrationTests;

[Collection(BillingServiceGroup.Name)]
public sealed class InvoiceFlowTests(BillingServiceFixture fixture)
{
    private readonly BillingClient _client = new(fixture.Factory.CreateClient());

    private static DateTimeOffset RecentVisit => new(DateTime.UtcNow.Date.AddHours(8), TimeSpan.Zero);

    private async Task<InvoiceDetailResponse> WaitForDetailAsync(Guid appointmentId, string token, Func<InvoiceDetailResponse, bool> isReady)
    {
        InvoiceDetailResponse? ready = null;
        await Eventually.TrueAsync(async () =>
        {
            var summary = await _client.FindInvoiceForAppointmentAsync(appointmentId, token);
            if (summary is null)
            {
                return false;
            }

            var detail = await _client.GetAsync<InvoiceDetailResponse>($"/api/billing/invoices/{summary.Id}", token);
            ready = isReady(detail) ? detail : null;
            return ready is not null;
        });
        return ready!;
    }

    [Fact]
    public async Task Records_in_any_order_land_on_the_draft_and_only_the_clinic_sees_it()
    {
        var clinic = TestClinic.Create();
        var otherClinic = TestClinic.Create();
        var appointmentId = Guid.NewGuid();
        var visit = RecentVisit;

        await fixture.Events.RecordAsync(clinic, "vaccination", new { vaccine = "Rabies" }, visit.AddMinutes(5));
        var completedEventId = await fixture.Events.AppointmentAsync(clinic, "completed", appointmentId, visit);
        await fixture.Events.RecordAsync(clinic, "weight", new { kg = 30.1 }, visit.AddMinutes(10));
        await fixture.Events.RecordAsync(
            clinic,
            "visit",
            new { diagnosis = "Otitis", medications = new[] { new { name = "Otic drops", dosage = "5 drops" } } },
            visit.AddMinutes(20));
        await fixture.Events.AppointmentAsync(clinic, "completed", appointmentId, visit, completedEventId);

        var draft = await WaitForDetailAsync(appointmentId, TestTokens.Vet(clinic), detail => detail.Lines.Count == 3);

        draft.Status.ShouldBe(InvoiceStatus.Draft);
        draft.PetName.ShouldBe("Max");
        draft.Currency.ShouldBe("EUR");
        draft.Lines.Select(line => line.Code).ShouldBe([PriceCodes.Consult, PriceCodes.Vaccine, PriceCodes.Medication]);
        draft.TotalCents.ShouldBe(4500 + 3500 + 1500);
        draft.Number.ShouldMatch(@"^NP-\d{4}-000001$");
        draft.ClinicName.ShouldBe("North Paws Veterinary Clinic");

        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/billing/invoices/{draft.Id}", TestTokens.Owner(clinic))).ShouldBe(HttpStatusCode.NotFound);
        (await _client.GetAsync<InvoicePageResponse>("/api/billing/invoices", TestTokens.Owner(clinic))).Total.ShouldBe(0);
        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/billing/invoices/{draft.Id}", TestTokens.Vet(otherClinic))).ShouldBe(HttpStatusCode.NotFound);
        (await _client.GetAsync<InvoicePageResponse>("/api/billing/invoices", TestTokens.Vet(otherClinic))).Total.ShouldBe(0);

        var adminPage = await _client.GetAsync<InvoicePageResponse>($"/api/billing/invoices?clinicId={clinic.ClinicId}&status=draft", TestTokens.Admin());
        var listed = adminPage.Items.ShouldHaveSingleItem();
        listed.Id.ShouldBe(draft.Id);
        listed.ClinicName.ShouldBe("North Paws Veterinary Clinic");

        var petInvoices = $"/api/billing/pets/{draft.PetId}/invoices";
        (await _client.GetAsync<List<InvoiceSummaryResponse>>(petInvoices, TestTokens.Vet(clinic))).ShouldHaveSingleItem().Id.ShouldBe(draft.Id);
        (await _client.GetAsync<List<InvoiceSummaryResponse>>(petInvoices, TestTokens.Vet(otherClinic))).ShouldBeEmpty();
        (await _client.GetAsync<List<InvoiceSummaryResponse>>(petInvoices, TestTokens.Owner(clinic))).ShouldBeEmpty();
    }

    [Fact]
    public async Task A_demo_admin_reads_the_clinic_of_its_token_only()
    {
        var clinic = TestClinic.Create();
        var otherClinic = TestClinic.Create();
        var appointmentId = Guid.NewGuid();
        var otherAppointmentId = Guid.NewGuid();
        await fixture.Events.AppointmentAsync(clinic, "completed", appointmentId, RecentVisit);
        await fixture.Events.AppointmentAsync(otherClinic, "completed", otherAppointmentId, RecentVisit);
        var own = await WaitForDetailAsync(appointmentId, TestTokens.Vet(clinic), _ => true);
        var foreign = await WaitForDetailAsync(otherAppointmentId, TestTokens.Vet(otherClinic), _ => true);
        var demoAdmin = TestTokens.DemoAdmin(clinic);

        var page = await _client.GetAsync<InvoicePageResponse>("/api/billing/invoices", demoAdmin);
        page.Items.ShouldAllBe(item => item.ClinicId == clinic.ClinicId);
        page.Items.Select(item => item.Id).ShouldContain(own.Id);
        (await _client.GetAsync<InvoiceDetailResponse>($"/api/billing/invoices/{own.Id}", demoAdmin)).Id.ShouldBe(own.Id);
        (await _client.GetAsync<PriceListResponse>("/api/billing/price-list", demoAdmin)).Items.ShouldNotBeEmpty();
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/summary", demoAdmin)).ShouldBe(HttpStatusCode.OK);

        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/billing/invoices/{foreign.Id}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/billing/invoices?clinicId={otherClinic.ClinicId}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/billing/price-list?clinicId={otherClinic.ClinicId}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Get, $"/api/billing/summary?clinicId={otherClinic.ClinicId}", demoAdmin)).ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{own.Id}/issue", demoAdmin)).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Get, "/api/billing/invoices", TestTokens.Create(Guid.NewGuid(), "admin", null, demo: "demo-session")))
            .ShouldBe(HttpStatusCode.Forbidden);
        (await _client.GetAsync<InvoiceDetailResponse>($"/api/billing/invoices/{foreign.Id}", TestTokens.Create(Guid.NewGuid(), "admin", clinic.ClinicId)))
            .Id.ShouldBe(foreign.Id);
    }

    [Fact]
    public async Task Vet_edits_and_issues_then_owner_pays_and_events_are_published()
    {
        var clinic = TestClinic.Create();
        var appointmentId = Guid.NewGuid();
        await fixture.Events.AppointmentAsync(clinic, "completed", appointmentId, RecentVisit);
        var vet = TestTokens.Vet(clinic);
        var owner = TestTokens.Owner(clinic);
        var draft = await WaitForDetailAsync(appointmentId, vet, _ => true);

        var withLine = await _client.PostInvoiceAsync($"/api/billing/invoices/{draft.Id}/lines", vet, new { description = "Nail trim", unitPriceCents = 800, quantity = 2 });
        withLine.TotalCents.ShouldBe(4500 + 1600);
        var withCode = await _client.PostInvoiceAsync($"/api/billing/invoices/{draft.Id}/lines", vet, new { code = PriceCodes.Vaccine });
        withCode.TotalCents.ShouldBe(4500 + 1600 + 3500);
        using (var removed = await _client.SendAsync(HttpMethod.Delete, $"/api/billing/invoices/{draft.Id}/lines/{withCode.Lines[^1].Id}", vet))
        {
            removed.StatusCode.ShouldBe(HttpStatusCode.OK);
        }

        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/lines", vet, new { code = "UNKNOWN" })).ShouldBe(HttpStatusCode.BadRequest);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/pay", owner, new { method = "card" })).ShouldBe(HttpStatusCode.NotFound);

        var issued = await _client.PostInvoiceAsync($"/api/billing/invoices/{draft.Id}/issue", vet);
        issued.Status.ShouldBe(InvoiceStatus.Issued);
        issued.TotalCents.ShouldBe(6100);

        var issuedEvent = await fixture.BillingTopic.WaitForAsync(draft.Id, InvoiceEvents.Issued);
        issuedEvent.GetProperty("source").GetString().ShouldBe(InvoiceEvents.Source);
        issuedEvent.GetProperty("data").GetProperty("totalCents").GetInt64().ShouldBe(6100);
        issuedEvent.GetProperty("data").GetProperty("invoiceNumber").GetString().ShouldBe(draft.Number);

        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/issue", vet)).ShouldBe(HttpStatusCode.Conflict);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/pay", vet, new { method = "card" })).ShouldBe(HttpStatusCode.Forbidden);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/pay", TestTokens.Create(Guid.NewGuid(), "owner", clinic.ClinicId), new { method = "card" }))
            .ShouldBe(HttpStatusCode.NotFound);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/pay", owner, new { method = "cash" })).ShouldBe(HttpStatusCode.BadRequest);

        var ownerList = await _client.GetAsync<InvoicePageResponse>("/api/billing/invoices", owner);
        ownerList.Items.ShouldHaveSingleItem().Status.ShouldBe(InvoiceStatus.Issued);

        var paid = await _client.PostInvoiceAsync($"/api/billing/invoices/{draft.Id}/pay", owner, new { method = "card" });
        paid.Status.ShouldBe(InvoiceStatus.Paid);
        paid.Payment.ShouldNotBeNull().Method.ShouldBe("card");
        paid.Payment.AmountCents.ShouldBe(6100);
        await fixture.BillingTopic.WaitForAsync(draft.Id, InvoiceEvents.Paid);

        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/pay", owner, new { method = "card" })).ShouldBe(HttpStatusCode.Conflict);
        (await _client.StatusOfAsync(HttpMethod.Post, $"/api/billing/invoices/{draft.Id}/void", vet)).ShouldBe(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Adding_a_line_beyond_the_limit_is_a_conflict()
    {
        var clinic = TestClinic.Create();
        var appointmentId = Guid.NewGuid();
        await fixture.Events.AppointmentAsync(clinic, "completed", appointmentId, RecentVisit);
        var vet = TestTokens.Vet(clinic);
        var draft = await WaitForDetailAsync(appointmentId, vet, _ => true);
        var path = $"/api/billing/invoices/{draft.Id}/lines";
        for (var count = draft.Lines.Count; count < Domain.Invoices.Invoice.MaxLines; count++)
        {
            await _client.PostInvoiceAsync(path, vet, new { description = $"Item {count}", unitPriceCents = 100 });
        }

        using var response = await _client.SendAsync(HttpMethod.Post, path, vet, new { description = "One too many", unitPriceCents = 100 });

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        (await response.Content.ReadAsStringAsync()).ShouldContain($"An invoice holds at most {Domain.Invoices.Invoice.MaxLines} lines.");
        (await _client.GetAsync<InvoiceDetailResponse>($"/api/billing/invoices/{draft.Id}", vet)).Lines.Count.ShouldBe(Domain.Invoices.Invoice.MaxLines);
    }

    [Fact]
    public async Task A_record_that_arrives_after_the_vet_issued_lands_on_a_follow_up_draft()
    {
        var clinic = TestClinic.Create("America/New_York", "Canal Street Vets");
        var appointmentId = Guid.NewGuid();
        var visit = new DateTimeOffset(DateTime.UtcNow.Date.AddHours(14), TimeSpan.Zero);
        await fixture.Events.AppointmentAsync(clinic, "completed", appointmentId, visit);
        var vet = TestTokens.Vet(clinic);
        var draft = await WaitForDetailAsync(appointmentId, vet, _ => true);
        await _client.PostInvoiceAsync($"/api/billing/invoices/{draft.Id}/issue", vet);

        await fixture.Events.RecordAsync(clinic, "medication", new { name = "Antibiotic", dosage = "1 tablet" }, visit.AddHours(1));

        var followUp = await Eventually.ValueAsync(() => _client.FindFollowUpAsync(draft.Id, vet));
        followUp.Status.ShouldBe(InvoiceStatus.Draft);
        followUp.AppointmentId.ShouldBe(appointmentId);
        followUp.TotalCents.ShouldBe(1500);
        followUp.Currency.ShouldBe("USD");
        followUp.Number.ShouldBe($"CS-{draft.ServiceDate.Year}-000002");
        var detail = await _client.GetAsync<InvoiceDetailResponse>($"/api/billing/invoices/{followUp.Id}", vet);
        detail.ServiceDate.ShouldBe(draft.ServiceDate);
        detail.Lines.ShouldHaveSingleItem().Description.ShouldBe("Antibiotic");
    }

    [Fact]
    public async Task No_show_is_issued_at_once_and_voiding_publishes_an_event()
    {
        var clinic = TestClinic.Create("America/New_York", clinicName: null);
        var appointmentId = Guid.NewGuid();
        await fixture.Events.AppointmentAsync(clinic, "cancelled", Guid.NewGuid(), RecentVisit);
        await fixture.Events.AppointmentAsync(clinic, "no_show", appointmentId, RecentVisit);
        var owner = TestTokens.Owner(clinic);

        var invoice = await WaitForDetailAsync(appointmentId, owner, _ => true);

        invoice.Status.ShouldBe(InvoiceStatus.Issued);
        invoice.Currency.ShouldBe("USD");
        invoice.ClinicName.ShouldBeNull();
        invoice.Number.ShouldStartWith(Billing.Domain.Clinics.ClinicPrefix.FromClinicId(clinic.ClinicId) + "-");
        invoice.Lines.ShouldHaveSingleItem().Code.ShouldBe(PriceCodes.NoShow);
        (await _client.GetAsync<InvoicePageResponse>("/api/billing/invoices", TestTokens.Vet(clinic))).Total.ShouldBe(1);
        await fixture.BillingTopic.WaitForAsync(invoice.Id, InvoiceEvents.Issued);

        var voided = await _client.PostInvoiceAsync($"/api/billing/invoices/{invoice.Id}/void", TestTokens.Vet(clinic));
        voided.Status.ShouldBe(InvoiceStatus.Void);
        await fixture.BillingTopic.WaitForAsync(invoice.Id, InvoiceEvents.Void);
    }

    [Fact]
    public async Task Historical_drafts_are_issued_by_the_finaliser_at_ends_at_plus_the_delay()
    {
        var clinic = TestClinic.Create(clinicName: "Canal Street Vets");
        var appointmentId = Guid.NewGuid();
        var historicalStart = new DateTimeOffset(2024, 11, 4, 9, 0, 0, TimeSpan.Zero);
        await fixture.Events.AppointmentAsync(clinic, "completed", appointmentId, historicalStart);

        var issued = await WaitForDetailAsync(appointmentId, TestTokens.Vet(clinic), detail => detail.Status == InvoiceStatus.Issued);

        issued.IssuedAt.ShouldBe(historicalStart.AddMinutes(30).AddHours(24));
        issued.Number.ShouldBe("CS-2024-000001");
        issued.ServiceDate.ShouldBe(new DateOnly(2024, 11, 4));
        await fixture.BillingTopic.WaitForAsync(issued.Id, InvoiceEvents.Issued);

        var summary = await _client.GetAsync<Billing.Contracts.Summaries.RevenueSummary>(
            "/api/billing/summary?from=2024-11-01&to=2024-11-30",
            TestTokens.Vet(clinic));
        summary.Totals.ShouldHaveSingleItem().IssuedCents.ShouldBe(4500);
        summary.Months.ShouldHaveSingleItem().Month.ShouldBe("2024-11");
        summary.CountsByStatus.Issued.ShouldBe(1);
    }

    [Fact]
    public async Task Issued_invoices_of_kept_appointments_are_left_out_of_the_auto_pay_query()
    {
        var clinic = TestClinic.Create();
        var kept = Guid.NewGuid();
        var other = Guid.NewGuid();
        var start = new DateTimeOffset(2025, 3, 3, 9, 0, 0, TimeSpan.Zero);
        await fixture.Events.AppointmentAsync(clinic, "no_show", kept, start);
        await fixture.Events.AppointmentAsync(clinic, "no_show", other, start.AddHours(1));
        await WaitForDetailAsync(kept, TestTokens.Vet(clinic), detail => detail.Status == InvoiceStatus.Issued);
        await WaitForDetailAsync(other, TestTokens.Vet(clinic), detail => detail.Status == InvoiceStatus.Issued);

        await using var scope = fixture.Factory.Services.CreateAsyncScope();
        var store = scope.ServiceProvider.GetRequiredService<IBillingStore>();
        var due = await store.Invoices.ListIssuedBeforeAsync(start.AddDays(1), [kept], 1000, CancellationToken.None);

        due.ShouldContain(invoice => invoice.AppointmentId == other);
        due.ShouldNotContain(invoice => invoice.AppointmentId == kept);
    }
}
