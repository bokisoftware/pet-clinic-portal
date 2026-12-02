using Billing.Core.Entities;
using Billing.Core.Models;
using Billing.Core.Services;
using Billing.Core.Tests.Support;
using PetPortal.Primitives;

namespace Billing.Core.Tests.Services;

public sealed class InvoiceAccessTests
{
    private static readonly DateTimeOffset VisitStart = new(2026, 10, 17, 8, 0, 0, TimeSpan.Zero);
    private static readonly Guid OtherClinicId = Guid.NewGuid();

    private static List<Invoice> Visible(List<Invoice> invoices, Caller caller, Guid? requestedClinicId = null) =>
        invoices.Where(InvoiceAccess.Scope(caller, requestedClinicId).Includes).ToList();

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

        Visible(invoices, owner).Select(invoice => invoice.Status).ShouldBe([InvoiceStatus.Issued, InvoiceStatus.Issued]);
        InvoiceAccess.CanView(invoices[0], owner).ShouldBeFalse();
        InvoiceAccess.CanView(invoices[1], new Caller(Guid.NewGuid(), CallerRole.Owner, null)).ShouldBeFalse();
    }

    [Fact]
    public async Task Vet_sees_every_status_of_their_clinic_only()
    {
        var invoices = await InvoicesAsync();
        var vet = new Caller(TestEvents.VetUserId, CallerRole.Vet, TestEvents.ClinicId);

        Visible(invoices, vet).Count.ShouldBe(2);
        Visible(invoices, vet with { ClinicId = null }).ShouldBeEmpty();
        InvoiceAccess.CanEdit(invoices[2], vet).ShouldBeFalse();
        InvoiceAccess.CanEdit(invoices[0], vet).ShouldBeTrue();
    }

    [Fact]
    public async Task Admin_and_service_see_everything_or_one_clinic()
    {
        var invoices = await InvoicesAsync();
        var admin = new Caller(Guid.NewGuid(), CallerRole.Admin, null);
        var service = new Caller(Guid.NewGuid(), CallerRole.Service, null);

        Visible(invoices, admin).Count.ShouldBe(3);
        Visible(invoices, service, OtherClinicId).ShouldHaveSingleItem();
        InvoiceAccess.CanEdit(invoices[0], admin).ShouldBeFalse();
        InvoiceAccess.CanPay(invoices[0], admin).ShouldBeFalse();
    }

    [Fact]
    public async Task Demo_admin_sees_the_clinic_of_its_token_only()
    {
        var invoices = await InvoicesAsync();
        var demoAdmin = new Caller(Guid.NewGuid(), CallerRole.Admin, TestEvents.ClinicId, "demo-session");

        demoAdmin.SeesEveryClinic.ShouldBeFalse();
        demoAdmin.IsDemoAdmin.ShouldBeTrue();
        Visible(invoices, demoAdmin).Count.ShouldBe(2);
        Visible(invoices, demoAdmin, TestEvents.ClinicId).Count.ShouldBe(2);
        InvoiceAccess.CanView(invoices[2], demoAdmin).ShouldBeFalse();
        InvoiceAccess.CanEdit(invoices[0], demoAdmin).ShouldBeFalse();
        Should.Throw<ResourceNotFoundException>(() => Visible(invoices, demoAdmin, OtherClinicId));
        Should.Throw<ResourceNotFoundException>(() => Visible(invoices, demoAdmin with { ClinicId = null }));
        InvoiceAccess.ReportingClinic(demoAdmin, null).ShouldBe(TestEvents.ClinicId);
        InvoiceAccess.ReportingClinic(demoAdmin, TestEvents.ClinicId).ShouldBe(TestEvents.ClinicId);
        Should.Throw<ResourceNotFoundException>(() => InvoiceAccess.ReportingClinic(demoAdmin, OtherClinicId));
        new Caller(Guid.NewGuid(), CallerRole.Admin, TestEvents.ClinicId).SeesEveryClinic.ShouldBeTrue();
    }

    [Fact]
    public void Clinic_scope_is_the_vet_clinic_or_the_admin_choice()
    {
        var requested = Guid.NewGuid();

        InvoiceAccess.ReportingClinic(new Caller(Guid.NewGuid(), CallerRole.Vet, TestEvents.ClinicId), requested).ShouldBe(TestEvents.ClinicId);
        InvoiceAccess.ReportingClinic(new Caller(Guid.NewGuid(), CallerRole.Admin, null), requested).ShouldBe(requested);
        InvoiceAccess.ReportingClinic(new Caller(Guid.NewGuid(), CallerRole.Owner, null), requested).ShouldBeNull();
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
