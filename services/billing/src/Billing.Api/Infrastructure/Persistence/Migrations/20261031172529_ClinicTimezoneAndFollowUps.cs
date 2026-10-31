using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Billing.Api.Infrastructure.Persistence.Migrations
{
    public partial class ClinicTimezoneAndFollowUps : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_invoices_appointment_id",
                table: "invoices");

            migrationBuilder.DropIndex(
                name: "ix_invoices_status_appointment_ends_at",
                table: "invoices");

            migrationBuilder.DropIndex(
                name: "ix_billable_records_pet_id_service_date",
                table: "billable_records");

            migrationBuilder.DropColumn(
                name: "service_date",
                table: "billable_records");

            migrationBuilder.AddColumn<string>(
                name: "clinic_timezone",
                table: "price_lists",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "clinic_timezone",
                table: "invoices",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "follow_up_of_invoice_id",
                table: "invoices",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "received_at",
                table: "invoices",
                type: "timestamp with time zone",
                nullable: false,
                defaultValueSql: "now()");

            migrationBuilder.CreateIndex(
                name: "ix_invoices_appointment_id",
                table: "invoices",
                column: "appointment_id",
                unique: true,
                filter: "follow_up_of_invoice_id IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_invoices_follow_up_of_invoice_id",
                table: "invoices",
                column: "follow_up_of_invoice_id");

            migrationBuilder.CreateIndex(
                name: "ix_invoices_status_appointment_ends_at_received_at",
                table: "invoices",
                columns: new[] { "status", "appointment_ends_at", "received_at" });

            migrationBuilder.CreateIndex(
                name: "ix_billable_records_pet_id_occurred_at",
                table: "billable_records",
                columns: new[] { "pet_id", "occurred_at" });
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_invoices_appointment_id",
                table: "invoices");

            migrationBuilder.DropIndex(
                name: "ix_invoices_follow_up_of_invoice_id",
                table: "invoices");

            migrationBuilder.DropIndex(
                name: "ix_invoices_status_appointment_ends_at_received_at",
                table: "invoices");

            migrationBuilder.DropIndex(
                name: "ix_billable_records_pet_id_occurred_at",
                table: "billable_records");

            migrationBuilder.DropColumn(
                name: "clinic_timezone",
                table: "price_lists");

            migrationBuilder.DropColumn(
                name: "clinic_timezone",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "follow_up_of_invoice_id",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "received_at",
                table: "invoices");

            migrationBuilder.AddColumn<DateOnly>(
                name: "service_date",
                table: "billable_records",
                type: "date",
                nullable: false,
                defaultValue: new DateOnly(1, 1, 1));

            migrationBuilder.CreateIndex(
                name: "ix_invoices_appointment_id",
                table: "invoices",
                column: "appointment_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_invoices_status_appointment_ends_at",
                table: "invoices",
                columns: new[] { "status", "appointment_ends_at" });

            migrationBuilder.CreateIndex(
                name: "ix_billable_records_pet_id_service_date",
                table: "billable_records",
                columns: new[] { "pet_id", "service_date" });
        }
    }
}
