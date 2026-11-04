import './PatientInvoices.css';
import { useEffect, useRef } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useNavigate, useSearchParams } from 'react-router';
import { formatCents } from '../../../../../lib/format';
import type { InvoiceSummaryResponse } from '../../../../../api/generated/billing';
import { formatDate } from '../../../../../lib/format';
import { DataTable } from '../../../../../components/DataTable/DataTable';
import type { Column } from '../../../../../components/DataTable/DataTable.types';
import { ErrorState } from '../../../../../components/ErrorState';
import { LoadingState } from '../../../../../components/LoadingState';
import { StatusDot } from '../../../../../components/StatusDot';
import { invoiceStatusLabel, invoiceStatusTone } from '../../../lib/invoices';
import { InvoiceSheet } from '../InvoiceSheet';
import { useQuery } from '@tanstack/react-query';
import { petInvoicesQuery } from '../../../lib/queries';
import type { Props } from './PatientInvoices.types';

const INVOICE_PARAM = 'invoice';

function dateOf(invoice: InvoiceSummaryResponse): string {
  return invoice.issuedAt ?? invoice.createdAt;
}

function statusOf(invoice: InvoiceSummaryResponse) {
  return <StatusDot tone={invoiceStatusTone(invoice.status)} label={invoiceStatusLabel(invoice.status)} />;
}

export function PatientInvoices({ petId }: Props) {
  const invoices = useQuery(petInvoicesQuery(petId));
  const [params, setParams] = useSearchParams();
  const openId = params.get(INVOICE_PARAM);
  const navigate = useNavigate();
  const previousOpenId = useRef(openId);
  const openedInApp = useRef(false);
  useEffect(() => {
    if (previousOpenId.current === null && openId !== null) openedInApp.current = true;
    if (openId === null) openedInApp.current = false;
    previousOpenId.current = openId;
  }, [openId]);

  function hrefOf(invoice: InvoiceSummaryResponse): string {
    const next = new URLSearchParams(params);
    next.set(INVOICE_PARAM, invoice.id);
    return `?${next.toString()}`;
  }

  function close() {
    if (openedInApp.current) {
      void navigate(-1);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete(INVOICE_PARAM);
    setParams(next, { replace: true });
  }

  const columns: Column<InvoiceSummaryResponse>[] = [
    { key: 'number', header: 'Number', render: (i) => i.number, sortValue: (i) => i.number },
    {
      key: 'date',
      header: 'Date',
      render: (i) => formatDate(dateOf(i)),
      sortValue: (i) => Date.parse(dateOf(i)),
    },
    { key: 'status', header: 'Status', render: statusOf, sortValue: (i) => i.status },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      render: (i) => formatCents(i.totalCents, i.currency),
      sortValue: (i) => Number(i.totalCents),
    },
  ];

  return (
    <Box className="patient-invoices">
      {invoices.isPending && <LoadingState label="Loading invoices" />}
      {invoices.isError && (
        <ErrorState message="Invoices could not be loaded." onRetry={() => void invoices.refetch()} />
      )}
      {invoices.data && (
        <DataTable
          rows={invoices.data}
          columns={columns}
          getRowId={(i) => i.id}
          rowHref={hrefOf}
          defaultSort={{ key: 'date', direction: 'desc' }}
          emptyMessage="No invoices"
          testId="patient-invoices"
          rowTestId="patient-invoice-row"
          phoneCard={(i) => (
            <Stack className="phone-card">
              <Stack direction="row" className="card-head">
                <Typography variant="body1" className="card-title">
                  {i.number}
                </Typography>
                <Typography variant="body1" className="card-title">
                  {formatCents(i.totalCents, i.currency)}
                </Typography>
              </Stack>
              <Stack direction="row" className="card-head">
                <Typography variant="body2" className="card-muted">
                  {formatDate(dateOf(i))}
                </Typography>
                {statusOf(i)}
              </Stack>
            </Stack>
          )}
        />
      )}
      <InvoiceSheet invoiceId={openId} onClose={close} />
    </Box>
  );
}
