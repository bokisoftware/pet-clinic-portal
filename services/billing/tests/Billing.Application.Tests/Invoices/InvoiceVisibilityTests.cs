using Billing.Application.Access;
using Billing.Application.Invoices;
using Billing.Application.Tests.Support;
using Billing.Domain;
using Billing.Domain.Invoices;

namespace Billing.Application.Tests.Invoices;

public sealed class InvoiceVisibilityTests
{
    private static readonly DateTimeOffset VisitStart = new(2026, 10, 17, 8, 0, 0, TimeSpan.Zero);
    private static readonly Guid OtherClinicId = Guid.NewGuid();

    private static async Task<List<Invoice>> InvoicesAsync()
    {
        var harness = new BillingHarness();
        await harness.ProcessAsync(
            TestEvents.Appointment("completed", Guid.NewGuid(), VisitStart),
            TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart),
            TestEvents.Appointment("no_show", Guid.NewGuid(), VisitStart, clinicId: OtherClinicId));
        return harness.Store.InvoiceRows;
    }

    [Fact]
    public async Task Owner_sees_their_own_invoices_but_never_drafts()
    {
        var invoices = await InvoicesAsync();
        var owner = new Caller(TestEvents.OwnerUserId, CallerRole.Owner, null);

        invoices.AsQueryable().VisibleTo(owner).Select(invoice => invoice.Status).ShouldBe([InvoiceStatus.Issued, InvoiceStatus.Issued]);
        InvoiceVisibility.CanView(invoices[0], owner).ShouldBeFalse();
        InvoiceVisibility.CanView(invoices[1], new Caller(Guid.NewGuid(), CallerRole.Owner, null)).ShouldBeFalse();
    }

    [Fact]
    public async Task Vet_sees_every_status_of_their_clinic_only()
    {
        var invoices = await InvoicesAsync();
        var vet = new Caller(TestEvents.VetUserId, CallerRole.Vet, TestEvents.ClinicId);

        invoices.AsQueryable().VisibleTo(vet).Count().ShouldBe(2);
        invoices.AsQueryable().VisibleTo(vet with { ClinicId = null }).ShouldBeEmpty();
        InvoiceVisibility.CanManage(invoices[2], vet).ShouldBeFalse();
        InvoiceVisibility.CanManage(invoices[0], vet).ShouldBeTrue();
    }

    [Fact]
    public async Task Admin_and_service_see_everything_or_one_clinic()
    {
        var invoices = await InvoicesAsync();
        var admin = new Caller(Guid.NewGuid(), CallerRole.Admin, null);
        var service = new Caller(Guid.NewGuid(), CallerRole.Service, null);

        invoices.AsQueryable().VisibleTo(admin).Count().ShouldBe(3);
        invoices.AsQueryable().VisibleTo(service, OtherClinicId).ShouldHaveSingleItem();
        InvoiceVisibility.CanManage(invoices[0], admin).ShouldBeFalse();
        InvoiceVisibility.CanPay(invoices[0], admin).ShouldBeFalse();
    }

    [Fact]
    public async Task Demo_admin_sees_the_clinic_of_its_token_only()
    {
        var invoices = await InvoicesAsync();
        var demoAdmin = new Caller(Guid.NewGuid(), CallerRole.Admin, TestEvents.ClinicId, "demo-session");

        demoAdmin.SeesEveryClinic.ShouldBeFalse();
        demoAdmin.IsDemoAdmin.ShouldBeTrue();
        invoices.AsQueryable().VisibleTo(demoAdmin).Count().ShouldBe(2);
        invoices.AsQueryable().VisibleTo(demoAdmin, TestEvents.ClinicId).Count().ShouldBe(2);
        InvoiceVisibility.CanView(invoices[2], demoAdmin).ShouldBeFalse();
        InvoiceVisibility.CanManage(invoices[0], demoAdmin).ShouldBeFalse();
        Should.Throw<ResourceNotFoundException>(() => invoices.AsQueryable().VisibleTo(demoAdmin, OtherClinicId));
        Should.Throw<ResourceNotFoundException>(() => invoices.AsQueryable().VisibleTo(demoAdmin with { ClinicId = null }));
        InvoiceVisibility.ClinicScope(demoAdmin, null).ShouldBe(TestEvents.ClinicId);
        InvoiceVisibility.ClinicScope(demoAdmin, TestEvents.ClinicId).ShouldBe(TestEvents.ClinicId);
        Should.Throw<ResourceNotFoundException>(() => InvoiceVisibility.ClinicScope(demoAdmin, OtherClinicId));
        new Caller(Guid.NewGuid(), CallerRole.Admin, TestEvents.ClinicId).SeesEveryClinic.ShouldBeTrue();
    }

    [Fact]
    public void Clinic_scope_is_the_vet_clinic_or_the_admin_choice()
    {
        var requested = Guid.NewGuid();

        InvoiceVisibility.ClinicScope(new Caller(Guid.NewGuid(), CallerRole.Vet, TestEvents.ClinicId), requested).ShouldBe(TestEvents.ClinicId);
        InvoiceVisibility.ClinicScope(new Caller(Guid.NewGuid(), CallerRole.Admin, null), requested).ShouldBe(requested);
        InvoiceVisibility.ClinicScope(new Caller(Guid.NewGuid(), CallerRole.Owner, null), requested).ShouldBeNull();
    }

    [Fact]
    public void List_filter_applies_defaults_and_validates()
    {
        InvoiceListFilter.Create(null, null, null, null, null).ShouldBe(new InvoiceListFilter(null, null, null, 1, 20));
        InvoiceListFilter.Create("paid", null, null, 2, 50).Status.ShouldBe(InvoiceStatus.Paid);

        var error = Should.Throw<DomainValidationException>(() => InvoiceListFilter.Create("lost", null, null, 0, 101));
        error.Errors.Keys.ShouldBe(["status", "page", "pageSize"], ignoreOrder: true);
    }
}
