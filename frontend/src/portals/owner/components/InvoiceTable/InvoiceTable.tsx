import './InvoiceTable.css';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useParams } from 'react-router';
import { formatCents } from '../../../../lib/format';
import type { InvoiceSummaryResponse } from '../../../../api/generated/billing';
import { formatDate } from '../../../../lib/format';
import { DataTable, type Column } from '../../../../components/DataTable/DataTable';
import { StatusDot } from '../../../../components/StatusDot';
import { toShortId } from '../../../../lib/ids';
import { invoiceLabel, invoiceTone } from '../../lib/invoices';

type Props = {
  invoices: InvoiceSummaryResponse[];
  showPet: boolean;
  searchable: boolean;
  emptyMessage: string;
  testId: string;
  toolbar?: ReactNode;
};

function dateOf(invoice: InvoiceSummaryResponse): string {
  return invoice.issuedAt ?? invoice.createdAt;
}

export function InvoiceTable({ invoices, showPet, searchable, emptyMessage, testId, toolbar }: Props) {
  const { clinicSlug = '' } = useParams();

  function status(invoice: InvoiceSummaryResponse) {
    return (
      <StatusDot
        label={invoiceLabel(invoice.status)}
        tone={invoiceTone(invoice.status)}
        testId="invoice-status"
      />
    );
  }

  const columns: Column<InvoiceSummaryResponse>[] = [
    { key: 'number', header: 'Number', sortValue: (i) => i.number, render: (i) => i.number },
    ...(showPet
      ? [
          {
            key: 'pet',
            header: 'Pet',
            sortValue: (i: InvoiceSummaryResponse) => i.petName,
            render: (i: InvoiceSummaryResponse) => i.petName,
          },
        ]
      : []),
    {
      key: 'date',
      header: 'Date',
      sortValue: (i) => Date.parse(dateOf(i)),
      render: (i) => formatDate(dateOf(i)),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (i) => Number(i.totalCents),
      render: (i) => (
        <Typography component="span" variant="body2" className="amount">
          {formatCents(i.totalCents, i.currency)}
        </Typography>
      ),
    },
    { key: 'status', header: 'Status', sortValue: (i) => i.status, render: status },
  ];

  return (
    <Box className="invoice-table">
      <DataTable
        rows={[...invoices].sort((a, b) => Date.parse(dateOf(b)) - Date.parse(dateOf(a)))}
        columns={columns}
        getRowId={(i) => i.id}
        rowHref={(i) => `/portal/${clinicSlug}/invoices/${toShortId(i.id)}`}
        searchText={searchable ? (i) => `${i.number} ${i.petName}` : undefined}
        searchPlaceholder="Search invoices"
        toolbar={toolbar}
        defaultSort={{ key: 'date', direction: 'desc' }}
        emptyMessage={emptyMessage}
        testId={testId}
        rowTestId="invoice-item"
        phoneCard={(i) => (
          <Stack className="card">
            <Stack direction="row" className="card-row">
              <Typography variant="subtitle1">{i.number}</Typography>
              <Typography variant="subtitle1" className="amount">
                {formatCents(i.totalCents, i.currency)}
              </Typography>
            </Stack>
            <Stack direction="row" className="card-row">
              <Typography variant="body2" className="muted">
                {showPet ? `${i.petName} · ` : ''}
                {formatDate(dateOf(i))}
              </Typography>
              {status(i)}
            </Stack>
          </Stack>
        )}
      />
    </Box>
  );
}
