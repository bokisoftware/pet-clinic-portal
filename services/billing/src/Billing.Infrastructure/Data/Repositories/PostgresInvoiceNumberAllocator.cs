using System.Data;
using System.Data.Common;
using Billing.Core.Interfaces;
using Billing.Core.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Billing.Infrastructure.Data.Repositories;

internal sealed class PostgresInvoiceNumberAllocator(BillingDbContext db) : IInvoiceNumberAllocator
{
    private const string AllocateSql = """
        INSERT INTO clinic_invoice_sequences (clinic_id, year, last_number, prefix)
        VALUES (
            @clinic_id,
            @year,
            1,
            COALESCE(
                (SELECT prefix FROM clinic_invoice_sequences
                 WHERE clinic_id = @clinic_id AND prefix IS NOT NULL
                 ORDER BY year LIMIT 1),
                @prefix))
        ON CONFLICT (clinic_id, year)
        DO UPDATE SET
            last_number = clinic_invoice_sequences.last_number + 1,
            prefix = COALESCE(clinic_invoice_sequences.prefix, EXCLUDED.prefix)
        RETURNING last_number, prefix
        """;

    public async Task<string> NextNumberAsync(Guid clinicId, string? clinicName, int year, CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        if (connection.State != ConnectionState.Open)
        {
            await db.Database.OpenConnectionAsync(cancellationToken);
        }

        await using var command = connection.CreateCommand();
        command.CommandText = AllocateSql;
        command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
        AddParameter(command, "clinic_id", clinicId);
        AddParameter(command, "year", year);
        AddParameter(command, "prefix", ClinicPrefix.For(clinicId, clinicName));
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        await reader.ReadAsync(cancellationToken);
        return InvoiceNumber.Format(reader.GetString(1), year, reader.GetInt64(0));
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
