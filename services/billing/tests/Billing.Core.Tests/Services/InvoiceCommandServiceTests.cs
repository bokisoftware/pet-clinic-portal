using Billing.Core.Constants;
using Billing.Core.Dtos;
using Billing.Core.Entities;
using Billing.Core.Models;
using Billing.Core.Tests.Support;
using PetPortal.Primitives;

namespace Billing.Core.Tests.Services;

public sealed class InvoiceCommandServiceTests
{
    private static readonly DateTimeOffset VisitStart = new(2026, 10, 30, 8, 0, 0, TimeSpan.Zero);
    private static readonly Caller Vet = new(TestEvents.VetUserId, CallerRole.Vet, TestEvents.ClinicId);
    private static readonly Caller OtherClinicVet = new(Guid.NewGuid(), CallerRole.Vet, Guid.NewGuid());
    private static readonly Caller Owner = new(TestEvents.OwnerUserId, CallerRole.Owner, TestEvents.ClinicId);
    private static readonly Caller OtherOwner = new(Guid.NewGuid(), CallerRole.Owner, TestEvents.ClinicId);

    private readonly BillingHarness _harness = new();

    private async Task<Invoice> CreateDraftAsync()
    {
        await _harness.ProcessAsync(TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart));
        return _harness.Store.InvoiceRows.Last();
    }

    [Fact]
    public async Task Vet_issues_a_draft_of_their_clinic()
    {
        var draft = await CreateDraftAsync();

        var issued = await _harness.Commands.IssueAsync(draft.Id, Vet, CancellationToken.None);

        issued.Status.ShouldBe(InvoiceStatus.Issued);
        issued.IssuedAt.ShouldBe(_harness.Clock.GetUtcNow());
        _harness.Store.OutboxRows.ShouldHaveSingleItem().EventType.ShouldBe(InvoiceEvents.Issued);
    }

    [Fact]
    public async Task Vet_of_another_clinic_and_owners_cannot_manage_the_invoice()
    {
        var draft = await CreateDraftAsync();

        await Should.ThrowAsync<ResourceNotFoundException>(() => _harness.Commands.IssueAsync(draft.Id, OtherClinicVet, CancellationToken.None));
        await Should.ThrowAsync<ResourceNotFoundException>(() => _harness.Commands.VoidAsync(draft.Id, Owner, CancellationToken.None));
        await Should.ThrowAsync<ResourceNotFoundException>(() => _harness.Commands.IssueAsync(Guid.NewGuid(), Vet, CancellationToken.None));
        draft.Status.ShouldBe(InvoiceStatus.Draft);
    }

    [Fact]
    public async Task Clinic_manager_voids_an_issued_invoice_and_another_vet_cannot()
    {
        var draft = await CreateDraftAsync();
        await _harness.Commands.IssueAsync(draft.Id, Vet, CancellationToken.None);

        await Should.ThrowAsync<ResourceNotFoundException>(() => _harness.Commands.VoidAsync(draft.Id, Vet, CancellationToken.None));
        var voided = await _harness.Commands.VoidAsync(draft.Id, Vet with { IsManager = true }, CancellationToken.None);

        voided.Status.ShouldBe(InvoiceStatus.Void);
        _harness.Store.OutboxRows.Select(message => message.EventType).ShouldBe([InvoiceEvents.Issued, InvoiceEvents.Void]);
    }

    [Fact]
    public async Task Owner_pays_their_issued_invoice_by_card()
    {
        var draft = await CreateDraftAsync();
        await _harness.Commands.IssueAsync(draft.Id, Vet, CancellationToken.None);

        var paid = await _harness.Commands.PayAsync(draft.Id, PaymentMethods.Card, Owner, CancellationToken.None);

        paid.Status.ShouldBe(InvoiceStatus.Paid);
        paid.Payment!.Reference.ShouldStartWith("MOCK-20261031-");
        paid.Payment.AmountCents.ShouldBe(4500);
        _harness.Store.OutboxRows.Last().EventType.ShouldBe(InvoiceEvents.Paid);
    }

    [Fact]
    public async Task Paying_needs_the_card_method_the_owner_and_an_issued_invoice()
    {
        var draft = await CreateDraftAsync();

        await Should.ThrowAsync<DomainValidationException>(() => _harness.Commands.PayAsync(draft.Id, "cash", Owner, CancellationToken.None));
        await Should.ThrowAsync<ResourceNotFoundException>(() => _harness.Commands.PayAsync(draft.Id, PaymentMethods.Card, Owner, CancellationToken.None));
        await _harness.Commands.IssueAsync(draft.Id, Vet, CancellationToken.None);
        await _harness.Commands.PayAsync(draft.Id, PaymentMethods.Card, Owner, CancellationToken.None);
        await Should.ThrowAsync<DomainRuleException>(() => _harness.Commands.PayAsync(draft.Id, PaymentMethods.Card, Owner, CancellationToken.None));
        await Should.ThrowAsync<ResourceNotFoundException>(() => _harness.Commands.PayAsync(draft.Id, PaymentMethods.Card, OtherOwner, CancellationToken.None));
    }

    [Fact]
    public async Task Vet_adds_a_line_from_the_price_list_code()
    {
        var draft = await CreateDraftAsync();

        var invoice = await _harness.Commands.AddLineAsync(draft.Id, new AddInvoiceLineCommand(PriceCodes.Vaccine, null, 2, null), Vet, CancellationToken.None);

        var line = invoice.Lines[^1];
        (line.Code, line.Description, line.Quantity, line.UnitPriceCents).ShouldBe((PriceCodes.Vaccine, "Vaccination", 2, 3500L));
        invoice.TotalCents.ShouldBe(4500 + 7000);
    }

    [Fact]
    public async Task Vet_adds_a_custom_line_and_removes_it_again()
    {
        var draft = await CreateDraftAsync();

        var invoice = await _harness.Commands.AddLineAsync(draft.Id, new AddInvoiceLineCommand(null, "Nail trim", null, 800), Vet, CancellationToken.None);
        var custom = invoice.Lines[^1];
        custom.Code.ShouldBeNull();
        custom.Quantity.ShouldBe(1);

        invoice = await _harness.Commands.RemoveLineAsync(draft.Id, custom.Id, Vet, CancellationToken.None);
        invoice.Lines.ShouldHaveSingleItem();
    }

    [Fact]
    public async Task Lines_need_a_known_code_or_a_description_with_a_price()
    {
        var draft = await CreateDraftAsync();

        await Should.ThrowAsync<DomainValidationException>(() =>
            _harness.Commands.AddLineAsync(draft.Id, new AddInvoiceLineCommand("XRAY", null, 1, null), Vet, CancellationToken.None));
        await Should.ThrowAsync<DomainValidationException>(() =>
            _harness.Commands.AddLineAsync(draft.Id, new AddInvoiceLineCommand(null, "Nail trim", 1, null), Vet, CancellationToken.None));
        await Should.ThrowAsync<DomainValidationException>(() =>
            _harness.Commands.AddLineAsync(draft.Id, new AddInvoiceLineCommand(null, null, 1, 500), Vet, CancellationToken.None));
    }

    [Fact]
    public async Task Price_list_service_returns_unsaved_defaults_and_saves_replacements()
    {
        var clinicId = Guid.NewGuid();

        var defaults = await _harness.PriceLists.GetAsync(clinicId, CancellationToken.None);
        defaults.Items.Count.ShouldBe(7);
        _harness.Store.PriceListRows.ShouldBeEmpty();

        var saved = await _harness.PriceLists.ReplaceItemsAsync(clinicId, [new PriceListItem("CONSULT", "Exam", 5000)], null, CancellationToken.None);
        saved.Items.ShouldHaveSingleItem().Name.ShouldBe("Exam");
        _harness.Store.PriceListRows.ShouldHaveSingleItem();

        await _harness.PriceLists.ReplaceItemsAsync(clinicId, [new PriceListItem("CONSULT", "Exam", 5500)], null, CancellationToken.None);
        (await _harness.PriceLists.GetAsync(clinicId, CancellationToken.None)).Items.Single().UnitPriceCents.ShouldBe(5500);
    }
}
