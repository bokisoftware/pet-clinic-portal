using Billing.Core.Constants;
using Billing.Core.Entities;
using Billing.Core.Services;
using Billing.Core.Tests.Support;
using PetPortal.Primitives;

namespace Billing.Core.Tests.Entities;

public sealed class InvoiceTests
{
    private static readonly DateTimeOffset CreatedAt = TestInvoices.CreatedAt;

    [Fact]
    public void New_invoice_is_an_empty_draft()
    {
        var invoice = TestInvoices.Draft();

        invoice.Status.ShouldBe(InvoiceStatus.Draft);
        invoice.TotalCents.ShouldBe(0);
        invoice.Lines.ShouldBeEmpty();
        invoice.IssuedAt.ShouldBeNull();
    }

    [Fact]
    public void Very_long_pet_names_are_cut_to_the_column_limit()
    {
        TestInvoices.Draft(petName: new string('p', 300)).PetName.Length.ShouldBe(Invoice.MaxPetNameLength);
    }

    [Fact]
    public void Total_is_the_sum_of_quantity_times_unit_price()
    {
        var invoice = TestInvoices.DraftWithConsult();

        invoice.AddLine(new InvoiceLineSpec(PriceCodes.Medication, "Otic drops", 3, 1500));

        invoice.TotalCents.ShouldBe(9000);
        invoice.Lines.Select(line => line.Position).ShouldBe([1, 2]);
        invoice.Lines[1].TotalCents.ShouldBe(4500);
    }

    [Fact]
    public void Removing_a_line_recalculates_the_total()
    {
        var invoice = TestInvoices.Draft();
        var consult = invoice.AddLine(TestInvoices.Consult());
        invoice.AddLine(new InvoiceLineSpec(null, "Nail trim", 1, 800));

        invoice.RemoveLine(consult.Id);

        invoice.TotalCents.ShouldBe(800);
        invoice.Lines.ShouldHaveSingleItem().Description.ShouldBe("Nail trim");
    }

    [Fact]
    public void Removing_an_unknown_line_is_a_validation_error()
    {
        Should.Throw<DomainValidationException>(() => TestInvoices.Draft().RemoveLine(Guid.NewGuid()))
            .Errors.ShouldContainKey("lineId");
    }

    [Theory]
    [InlineData("", 1, 100, "description")]
    [InlineData("Drops", 0, 100, "quantity")]
    [InlineData("Drops", 1001, 100, "quantity")]
    [InlineData("Drops", 1, -1, "unitPriceCents")]
    [InlineData("Drops", 1, PriceListRules.MaxUnitPriceCents + 1, "unitPriceCents")]
    public void Invalid_lines_are_rejected(string description, int quantity, long unitPriceCents, string field)
    {
        var invoice = TestInvoices.Draft();

        Should.Throw<DomainValidationException>(() =>
                invoice.AddLine(new InvoiceLineSpec(null, description, quantity, unitPriceCents)))
            .Errors.Keys.ShouldBe([field]);
        invoice.Lines.ShouldBeEmpty();
    }

    [Fact]
    public void Issue_moves_draft_to_issued_and_records_the_change()
    {
        var invoice = TestInvoices.DraftWithConsult();
        var issuedAt = CreatedAt.AddDays(1);

        invoice.Issue(issuedAt);

        invoice.Status.ShouldBe(InvoiceStatus.Issued);
        invoice.IssuedAt.ShouldBe(issuedAt);
        invoice.PendingStatusChanges.ShouldHaveSingleItem().ShouldBe(new InvoiceStatusChange(InvoiceStatus.Issued, issuedAt, issuedAt));
    }

    [Fact]
    public void An_empty_draft_cannot_be_issued()
    {
        Should.Throw<DomainRuleException>(() => TestInvoices.Draft().Issue(CreatedAt));
    }

    [Fact]
    public void Issued_invoice_cannot_be_issued_again_or_edited()
    {
        var invoice = TestInvoices.Issued();
        var line = invoice.Lines[0];

        Should.Throw<DomainRuleException>(() => invoice.Issue(CreatedAt));
        Should.Throw<DomainRuleException>(() => invoice.AddLine(new InvoiceLineSpec(null, "Extra", 1, 1)));
        Should.Throw<DomainRuleException>(() => invoice.RemoveLine(line.Id));
    }

    [Fact]
    public void Paying_an_issued_invoice_records_the_payment()
    {
        var invoice = TestInvoices.Draft();
        invoice.AddLine(TestInvoices.Consult(quantity: 2));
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
        Should.Throw<DomainRuleException>(() => TestInvoices.DraftWithConsult().Pay(PaymentMethods.Card, "MOCK-1", CreatedAt));
        Should.Throw<DomainRuleException>(() => TestInvoices.Paid().Pay(PaymentMethods.Card, "MOCK-2", CreatedAt));
    }

    [Fact]
    public void Drafts_and_issued_invoices_can_be_voided_but_paid_and_void_ones_cannot()
    {
        var draft = TestInvoices.Draft();
        draft.Void(CreatedAt);
        draft.Status.ShouldBe(InvoiceStatus.Void);
        draft.VoidedAt.ShouldBe(CreatedAt);

        var issued = TestInvoices.Issued();
        issued.Void(CreatedAt);
        issued.Status.ShouldBe(InvoiceStatus.Void);

        Should.Throw<DomainRuleException>(() => TestInvoices.Paid().Void(CreatedAt));
        Should.Throw<DomainRuleException>(() => draft.Void(CreatedAt));
    }

    [Fact]
    public void Finalising_issues_a_draft_with_lines_and_voids_an_empty_one()
    {
        var withLines = TestInvoices.DraftWithConsult();
        var empty = TestInvoices.Draft();

        withLines.Finalise(CreatedAt);
        empty.Finalise(CreatedAt);

        withLines.Status.ShouldBe(InvoiceStatus.Issued);
        empty.Status.ShouldBe(InvoiceStatus.Void);
    }

    [Fact]
    public void Auto_issue_time_is_the_appointment_end_plus_the_delay_but_not_before_creation()
    {
        var invoice = TestInvoices.Draft();

        invoice.AutoIssueTime(TimeSpan.FromHours(24)).ShouldBe(invoice.AppointmentEndsAt.AddHours(24));
        invoice.AutoIssueTime(TimeSpan.Zero).ShouldBe(invoice.CreatedAt);
    }

    [Fact]
    public void Draining_status_changes_empties_the_pending_list()
    {
        var invoice = TestInvoices.Paid(CreatedAt.AddHours(1));

        invoice.DrainStatusChanges().Select(change => change.Status).ShouldBe([InvoiceStatus.Issued, InvoiceStatus.Paid]);
        invoice.PendingStatusChanges.ShouldBeEmpty();
    }

    [Fact]
    public void Announcement_time_can_differ_from_the_domain_time()
    {
        var invoice = TestInvoices.DraftWithConsult();
        var announcedAt = CreatedAt.AddDays(3);

        invoice.Issue(CreatedAt, announcedAt);

        invoice.IssuedAt.ShouldBe(CreatedAt);
        invoice.PendingStatusChanges.Single().AnnouncedAt.ShouldBe(announcedAt);
    }

    [Fact]
    public void Follow_up_drafts_copy_the_header_of_a_billed_invoice()
    {
        var invoice = TestInvoices.DraftWithConsult();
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
    public void An_invoice_holds_at_most_the_line_limit()
    {
        var invoice = TestInvoices.Draft();
        for (var index = 0; index < Invoice.MaxLines; index++)
        {
            invoice.AddLine(TestInvoices.Consult());
        }

        invoice.HasRoomForLine.ShouldBeFalse();
        Should.Throw<DomainRuleException>(() => invoice.AddLine(TestInvoices.Consult()))
            .Message.ShouldBe($"An invoice holds at most {Invoice.MaxLines} lines.");
        invoice.RemoveLine(invoice.Lines[0].Id);
        invoice.AddLine(TestInvoices.Consult()).Position.ShouldBe(Invoice.MaxLines + 1);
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

    [Fact]
    public void Payment_references_identify_card_and_demo_payments()
    {
        PaymentReference.ForCard(CreatedAt).ShouldMatch("^MOCK-20261017-[0-9A-F]{10}$");
        PaymentReference.ForDemo("NP-2026-000001").ShouldBe("DEMO-NP-2026-000001");
    }
}
