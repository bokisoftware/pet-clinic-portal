import './PatientInvoices.css';
import { QueryView } from '../../../../../components/ui/QueryView';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { formatCents, formatDate } from '../../../../../utils/format';
import type { InvoiceSummaryResponse } from '../../../../../api/generated';
import { DataTable } from '../../../../../components/ui/DataTable/DataTable';
import type { Column } from '../../../../../components/ui/DataTable/DataTable';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { invoiceLabel, invoiceTone } from '../../../../../utils/invoices';
import { InvoiceSheet } from '../InvoiceSheet';
import { useQuery } from '@tanstack/react-query';
import { listPetInvoicesOptions } from '../../../../../api/generated/@tanstack/react-query.gen';

const INVOICE_PARAM = 'invoice';

function dateOf(invoice: InvoiceSummaryResponse): string {
  return invoice.issuedAt ?? invoice.createdAt;
}

export type Props = { petId: string };

export function PatientInvoices({ petId }: Props) {
  function statusOf(invoice: InvoiceSummaryResponse) {
    return <StatusDot tone={invoiceTone(invoice.status)} label={invoiceLabel(invoice.status, 'vet')} />;
  }

  const invoices = useQuery(listPetInvoicesOptions({ path: { petId } }));
  const [params, setParams] = useSearchParams();
  const openId = params.get(INVOICE_PARAM);
  const navigate = useNavigate();
  const location = useLocation();

  function hrefOf(invoice: InvoiceSummaryResponse): string {
    const next = new URLSearchParams(params);
    next.set(INVOICE_PARAM, invoice.id);
    return `?${next.toString()}`;
  }

  function close() {
    if (location.key !== 'default') {
      void navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete(INVOICE_PARAM);
    setParams(next, { replace: true });
  }

  const columns: Column<InvoiceSummaryResponse>[] = [
    {
      key: 'number',
      header: 'Number',
      render: (invoice) => invoice.number,
      sortValue: (invoice) => invoice.number,
    },
    {
      key: 'date',
      header: 'Date',
      render: (invoice) => formatDate(dateOf(invoice)),
      sortValue: (invoice) => Date.parse(dateOf(invoice)),
    },
    { key: 'status', header: 'Status', render: statusOf, sortValue: (invoice) => invoice.status },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (invoice) => formatCents(invoice.totalCents, invoice.currency),
      sortValue: (invoice) => invoice.totalCents,
    },
  ];

  return (
    <Box className="patient-invoices">
      <QueryView query={invoices} loading="Loading invoices" error="Invoices could not be loaded.">
        {(loadedInvoices) => (
          <DataTable
            rows={loadedInvoices}
            columns={columns}
            getRowId={(invoice) => invoice.id}
            rowHref={hrefOf}
            defaultSort={{ key: 'date', direction: 'desc' }}
            emptyMessage="No invoices"
            testId="patient-invoices"
            rowTestId="patient-invoice-row"
            phoneCard={(invoice) => (
              <Stack className="phone-card">
                <Stack direction="row" className="card-head">
                  <Typography variant="body1" className="card-title">
                    {invoice.number}
                  </Typography>
                  <Typography variant="body1" className="card-title">
                    {formatCents(invoice.totalCents, invoice.currency)}
                  </Typography>
                </Stack>
                <Stack direction="row" className="card-head">
                  <Typography variant="body2" className="card-muted">
                    {formatDate(dateOf(invoice))}
                  </Typography>
                  {statusOf(invoice)}
                </Stack>
              </Stack>
            )}
          />
        )}
      </QueryView>
      <InvoiceSheet invoiceId={openId} onClose={close} />
    </Box>
  );
}
