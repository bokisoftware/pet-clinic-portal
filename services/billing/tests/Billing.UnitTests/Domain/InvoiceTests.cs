using Billing.Api.Domain;

namespace Billing.UnitTests.Domain;

public sealed class InvoiceTests
{
    private static readonly DateTimeOffset CreatedAt = new(2026, 10, 17, 8, 31, 0, TimeSpan.Zero);

    internal static Invoice NewDraft(string currency = "EUR")
    {
        var header = new InvoiceHeader(
            Guid.NewGuid(),
            "AB-2026-000001",
            Guid.NewGuid(),
            "North Paws Veterinary Clinic",
            "Europe/Berlin",
            Guid.NewGuid(),
            Guid.NewGuid(),
            "Max",
            Guid.NewGuid(),
            currency,
            new DateOnly(2026, 10, 17),
            CreatedAt.AddMinutes(-1));
        return Invoice.CreateDraft(header, CreatedAt, CreatedAt);
    }

    [Fact]
    public void New_invoice_is_an_empty_draft()
    {
        var invoice = NewDraft();

        invoice.Status.ShouldBe(InvoiceStatus.Draft);
        invoice.TotalCents.ShouldBe(0);
        invoice.Lines.ShouldBeEmpty();
        invoice.IssuedAt.ShouldBeNull();
    }

    [Fact]
    public void Total_is_the_sum_of_quantity_times_unit_price()
    {
        var invoice = NewDraft();

        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Medication, "Otic drops", 3, 1500));

        invoice.TotalCents.ShouldBe(9000);
        invoice.Lines.Select(line => line.Position).ShouldBe([1, 2]);
        invoice.Lines[1].TotalCents.ShouldBe(4500);
    }

    [Fact]
    public void Removing_a_line_recalculates_the_total()
    {
        var invoice = NewDraft();
        var consult = invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        invoice.AddLine(new InvoiceLineSpec(null, "Nail trim", 1, 800));

        invoice.RemoveLine(consult.Id);

        invoice.TotalCents.ShouldBe(800);
        invoice.Lines.ShouldHaveSingleItem().Description.ShouldBe("Nail trim");
    }

    [Fact]
    public void Removing_an_unknown_line_is_a_validation_error()
    {
        var invoice = NewDraft();

        Should.Throw<DomainValidationException>(() => invoice.RemoveLine(Guid.NewGuid()))
            .Errors.ShouldContainKey("lineId");
    }

    [Theory]
    [InlineData("", 1, 100)]
    [InlineData("Drops", 0, 100)]
    [InlineData("Drops", 1001, 100)]
    [InlineData("Drops", 1, -1)]
    public void Invalid_lines_are_rejected(string description, int quantity, long unitPriceCents)
    {
        var invoice = NewDraft();

        Should.Throw<DomainValidationException>(() =>
            invoice.AddLine(new InvoiceLineSpec(null, description, quantity, unitPriceCents)));
        invoice.Lines.ShouldBeEmpty();
    }

    [Fact]
    public void Issue_moves_draft_to_issued_and_records_the_change()
    {
        var invoice = NewDraft();
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        var issuedAt = CreatedAt.AddDays(1);

        invoice.Issue(issuedAt);

        invoice.Status.ShouldBe(InvoiceStatus.Issued);
        invoice.IssuedAt.ShouldBe(issuedAt);
        invoice.PendingStatusChanges.ShouldHaveSingleItem().ShouldBe(new InvoiceStatusChange(InvoiceStatus.Issued, issuedAt, issuedAt));
    }

    [Fact]
    public void An_empty_draft_cannot_be_issued()
    {
        Should.Throw<DomainRuleException>(() => NewDraft().Issue(CreatedAt));
    }

    [Fact]
    public void Issued_invoice_cannot_be_issued_again_or_edited()
    {
        var invoice = NewDraft();
        var line = invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        invoice.Issue(CreatedAt);

        Should.Throw<DomainRuleException>(() => invoice.Issue(CreatedAt));
        Should.Throw<DomainRuleException>(() => invoice.AddLine(new InvoiceLineSpec(null, "Extra", 1, 1)));
        Should.Throw<DomainRuleException>(() => invoice.RemoveLine(line.Id));
    }

    [Fact]
    public void Paying_an_issued_invoice_records_the_payment()
    {
        var invoice = NewDraft();
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 2, 4500));
        invoice.Issue(CreatedAt);
        var paidAt = CreatedAt.AddDays(2);

        var payment = invoice.Pay(PaymentMethods.Card, "MOCK-1", paidAt);

        invoice.Status.ShouldBe(InvoiceStatus.Paid);
        invoice.PaidAt.ShouldBe(paidAt);
        payment.AmountCents.ShouldBe(9000);
        payment.Currency.ShouldBe("EUR");
        payment.Method.ShouldBe(PaymentMethods.Card);
        invoice.Payment.ShouldBeSameAs(payment);
    }

    [Fact]
    public void Drafts_and_paid_invoices_cannot_be_paid()
    {
        var draft = NewDraft();
        draft.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        Should.Throw<DomainRuleException>(() => draft.Pay(PaymentMethods.Card, "MOCK-1", CreatedAt));

        draft.Issue(CreatedAt);
        draft.Pay(PaymentMethods.Card, "MOCK-1", CreatedAt);
        Should.Throw<DomainRuleException>(() => draft.Pay(PaymentMethods.Card, "MOCK-2", CreatedAt));
    }

    [Fact]
    public void Drafts_and_issued_invoices_can_be_voided_but_paid_ones_cannot()
    {
        var draft = NewDraft();
        draft.Void(CreatedAt);
        draft.Status.ShouldBe(InvoiceStatus.Void);
        draft.VoidedAt.ShouldBe(CreatedAt);

        var issued = NewDraft();
        issued.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        issued.Issue(CreatedAt);
        issued.Void(CreatedAt);
        issued.Status.ShouldBe(InvoiceStatus.Void);

        var paid = NewDraft();
        paid.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        paid.Issue(CreatedAt);
        paid.Pay(PaymentMethods.Card, "MOCK-1", CreatedAt);
        Should.Throw<DomainRuleException>(() => paid.Void(CreatedAt));
        Should.Throw<DomainRuleException>(() => draft.Void(CreatedAt));
    }

    [Fact]
    public void Draining_status_changes_empties_the_pending_list()
    {
        var invoice = NewDraft();
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        invoice.Issue(CreatedAt);
        invoice.Pay(PaymentMethods.Card, "MOCK-1", CreatedAt.AddHours(1));

        invoice.DrainStatusChanges().Select(change => change.Status).ShouldBe([InvoiceStatus.Issued, InvoiceStatus.Paid]);
        invoice.PendingStatusChanges.ShouldBeEmpty();
    }

    [Fact]
    public void Announcement_time_can_differ_from_the_domain_time()
    {
        var invoice = NewDraft();
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        var announcedAt = CreatedAt.AddDays(3);

        invoice.Issue(CreatedAt, announcedAt);

        invoice.IssuedAt.ShouldBe(CreatedAt);
        invoice.PendingStatusChanges.Single().AnnouncedAt.ShouldBe(announcedAt);
    }

    [Fact]
    public void Follow_up_drafts_copy_the_header_of_a_billed_invoice()
    {
        var invoice = NewDraft();
        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Consult, "Consultation", 1, 4500));
        Should.Throw<DomainRuleException>(() => invoice.CreateFollowUpDraft(Guid.NewGuid(), "NP-2026-000002", CreatedAt, CreatedAt));
        invoice.Issue(CreatedAt);

        var followUp = invoice.CreateFollowUpDraft(Guid.NewGuid(), "NP-2026-000002", CreatedAt.AddDays(2), CreatedAt.AddDays(3));

        followUp.IsFollowUp.ShouldBeTrue();
        followUp.FollowUpOfInvoiceId.ShouldBe(invoice.Id);
        followUp.Status.ShouldBe(InvoiceStatus.Draft);
        followUp.Lines.ShouldBeEmpty();
        (followUp.AppointmentId, followUp.PetId, followUp.ServiceDate, followUp.Currency, followUp.ClinicTimezone)
            .ShouldBe((invoice.AppointmentId, invoice.PetId, invoice.ServiceDate, invoice.Currency, invoice.ClinicTimezone));
        followUp.ReceivedAt.ShouldBe(CreatedAt.AddDays(3));
    }

    [Fact]
    public void Status_names_round_trip()
    {
        foreach (var status in Enum.GetValues<InvoiceStatus>())
        {
            InvoiceStatusNames.Parse(status.ToName()).ShouldBe(status);
        }

        InvoiceStatusNames.TryParse("refunded", out _).ShouldBeFalse();
        Should.Throw<FormatException>(() => InvoiceStatusNames.Parse("refunded"));
        Should.Throw<ArgumentOutOfRangeException>(() => ((InvoiceStatus)42).ToName());
    }
}
