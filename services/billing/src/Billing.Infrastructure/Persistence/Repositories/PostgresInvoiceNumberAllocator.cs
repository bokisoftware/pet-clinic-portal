using System.Data;
using System.Data.Common;
using System.Globalization;
using Billing.Application.Invoices;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Billing.Infrastructure.Persistence.Repositories;

internal sealed class PostgresInvoiceNumberAllocator(BillingDbContext db) : IInvoiceNumberAllocator
{
    private const string AllocateSql = """
        INSERT INTO clinic_invoice_sequences (clinic_id, year, last_number)
        VALUES (@clinic_id, @year, 1)
        ON CONFLICT (clinic_id, year)
        DO UPDATE SET last_number = clinic_invoice_sequences.last_number + 1
        RETURNING last_number
        """;

    public async Task<long> NextAsync(Guid clinicId, int year, CancellationToken cancellationToken)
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
        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToInt64(result, CultureInfo.InvariantCulture);
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
