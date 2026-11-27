import './InvoiceTable.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useParams } from 'react-router';
import { formatCents, formatDate } from '../../../../lib/format';
import type { InvoiceSummaryResponse } from '../../../../api/generated';
import { DataTable } from '../../../../components/ui/DataTable/DataTable';
import type { Column } from '../../../../components/ui/DataTable/DataTable.types';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { invoiceLabel, invoiceTone } from '../../../../lib/invoices';
import type { Props } from './InvoiceTable.types';
import { dateOf } from './InvoiceTable.helpers';
import { ownerPath } from '../../../../app/paths';

export function InvoiceTable({ invoices, showPet, searchable, emptyMessage, testId, toolbar }: Props) {
  const { clinicSlug = '' } = useParams();

  function status(invoice: InvoiceSummaryResponse) {
    return (
      <StatusDot
        label={invoiceLabel(invoice.status, 'owner')}
        tone={invoiceTone(invoice.status)}
        testId="invoice-status"
      />
    );
  }

  const columns: Column<InvoiceSummaryResponse>[] = [
    ...(showPet
      ? [
          {
            key: 'pet',
            header: 'Pet',
            sortValue: (invoice: InvoiceSummaryResponse) => invoice.petName,
            render: (invoice: InvoiceSummaryResponse) => invoice.petName,
          },
        ]
      : []),
    {
      key: 'date',
      header: 'Date',
      sortValue: (invoice) => Date.parse(dateOf(invoice)),
      render: (invoice) => formatDate(dateOf(invoice)),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (invoice) => invoice.totalCents,
      render: (invoice) => (
        <Typography component="span" variant="body2" className="amount">
          {formatCents(invoice.totalCents, invoice.currency)}
        </Typography>
      ),
    },
    { key: 'status', header: 'Status', sortValue: (invoice) => invoice.status, render: status },
    {
      key: 'number',
      header: 'Number',
      sortValue: (invoice) => invoice.number,
      render: (invoice) => <span className="mono number">{invoice.number}</span>,
    },
  ];

  return (
    <Box className="invoice-table">
      <DataTable
        rows={[...invoices].sort((first, second) => Date.parse(dateOf(second)) - Date.parse(dateOf(first)))}
        columns={columns}
        getRowId={(invoice) => invoice.id}
        rowHref={(invoice) => ownerPath.invoice(clinicSlug, invoice.id)}
        searchText={searchable ? (invoice) => `${invoice.number} ${invoice.petName}` : undefined}
        searchPlaceholder="Search invoices"
        toolbar={toolbar}
        defaultSort={{ key: 'date', direction: 'desc' }}
        emptyMessage={emptyMessage}
        testId={testId}
        rowTestId="invoice-item"
        phoneCard={(invoice) => (
          <Stack className="card">
            <Stack direction="row" className="card-row">
              <Typography variant="subtitle1">{invoice.number}</Typography>
              <Typography variant="subtitle1" className="amount">
                {formatCents(invoice.totalCents, invoice.currency)}
              </Typography>
            </Stack>
            <Stack direction="row" className="card-row">
              <Typography variant="body2" className="muted">
                {showPet ? `${invoice.petName} · ` : ''}
                {formatDate(dateOf(invoice))}
              </Typography>
              {status(invoice)}
            </Stack>
          </Stack>
        )}
      />
    </Box>
  );
}
