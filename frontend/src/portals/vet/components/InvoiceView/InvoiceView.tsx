import './InvoiceView.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableFooter from '@mui/material/TableFooter';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import { formatCents } from '../../../../lib/format';
import type { InvoiceDetailResponse } from '../../../../api/generated/billing';
import { errorMessage } from '../../../../api/client';
import { formatCalendarDate, formatDate } from '../../../../lib/format';
import { ConfirmDialog } from '../../../../components/ConfirmDialog';
import { StatusDot } from '../../../../components/StatusDot';
import { invoiceStatusLabel, invoiceStatusTone } from '../../lib/invoices';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  addInvoiceLineMutation,
  getPriceListOptions,
  issueInvoiceMutation,
  removeInvoiceLineMutation,
  voidInvoiceMutation,
} from '../../../../api/generated/billing/@tanstack/react-query.gen';

type Props = { invoice: InvoiceDetailResponse; showNumber?: boolean };

export function InvoiceView({ invoice, showNumber = true }: Props) {
  const isDraft = invoice.status === 'draft';
  const canVoid = invoice.status === 'draft' || invoice.status === 'issued';
  const prices = useQuery({ ...getPriceListOptions(), enabled: isDraft });
  const addLine = useMutation(addInvoiceLineMutation());
  const removeLine = useMutation(removeInvoiceLineMutation());
  const issue = useMutation(issueInvoiceMutation());
  const voidInvoice = useMutation(voidInvoiceMutation());
  const [code, setCode] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [voiding, setVoiding] = useState(false);
  const busy = addLine.isPending || removeLine.isPending || issue.isPending || voidInvoice.isPending;
  const validQuantity = Number.isInteger(Number(quantity)) && Number(quantity) >= 1;

  async function run(action: () => Promise<unknown>, fallback: string) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, fallback));
    }
  }

  const dates: { label: string; value: string }[] = [
    { label: 'Service date', value: formatCalendarDate(invoice.serviceDate) },
  ];
  if (invoice.issuedAt) dates.push({ label: 'Issued', value: formatDate(invoice.issuedAt) });
  if (invoice.paidAt) dates.push({ label: 'Paid', value: formatDate(invoice.paidAt) });
  if (invoice.voidedAt) dates.push({ label: 'Voided', value: formatDate(invoice.voidedAt) });
  if (invoice.payment) dates.push({ label: 'Payment', value: invoice.payment.method });

  return (
    <Stack className="invoice-view" data-testid="invoice-view">
      <Stack direction="row" className="heading">
        {showNumber && (
          <Typography variant="h6" component="h2" data-testid="invoice-number">
            {invoice.number}
          </Typography>
        )}
        <StatusDot
          tone={invoiceStatusTone(invoice.status)}
          label={invoiceStatusLabel(invoice.status)}
          testId="invoice-status"
        />
      </Stack>
      <Stack direction="row" component="dl" className="dates">
        {dates.map((fact) => (
          <Stack key={fact.label} className="date">
            <Typography component="dt" variant="caption" className="muted">
              {fact.label}
            </Typography>
            <Typography component="dd" variant="body2" className="value">
              {fact.value}
            </Typography>
          </Stack>
        ))}
      </Stack>

      <TableContainer className="lines table-scroll">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Item</TableCell>
              <TableCell align="right">Qty</TableCell>
              <TableCell align="right" className="price-col">
                Price
              </TableCell>
              <TableCell align="right">Amount</TableCell>
              {isDraft && <TableCell className="remove-cell" />}
            </TableRow>
          </TableHead>
          <TableBody>
            {invoice.lines.length === 0 && (
              <TableRow>
                <TableCell colSpan={isDraft ? 5 : 4} className="muted">
                  No lines
                </TableCell>
              </TableRow>
            )}
            {invoice.lines.map((line) => (
              <TableRow key={line.id} data-testid="invoice-line">
                <TableCell className="description">{line.description}</TableCell>
                <TableCell align="right">{line.quantity}</TableCell>
                <TableCell align="right" className="price-col">
                  {formatCents(line.unitPriceCents, invoice.currency)}
                </TableCell>
                <TableCell align="right">{formatCents(line.totalCents, invoice.currency)}</TableCell>
                {isDraft && (
                  <TableCell align="right" className="remove-cell">
                    <IconButton
                      size="small"
                      aria-label={`Remove ${line.description}`}
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => removeLine.mutateAsync({ path: { id: invoice.id, lineId: line.id } }),
                          'The line could not be removed.',
                        )
                      }
                      data-testid="remove-invoice-line-button"
                    >
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="total">
              <TableCell colSpan={2}>Total</TableCell>
              <TableCell className="price-col" />
              <TableCell align="right" data-testid="invoice-total">
                {formatCents(invoice.totalCents, invoice.currency)}
              </TableCell>
              {isDraft && <TableCell className="remove-cell" />}
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>

      {isDraft && (
        <Stack
          direction="row"
          component="form"
          className="add-line"
          onSubmit={(event) => {
            event.preventDefault();
            if (!code || !validQuantity) return;
            void run(async () => {
              await addLine.mutateAsync({
                path: { id: invoice.id },
                body: { code, quantity: Number(quantity), description: null, unitPriceCents: null },
              });
              setCode('');
              setQuantity('1');
            }, 'The line could not be added.');
          }}
        >
          <TextField
            select
            label="Price list item"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            className="item"
            size="small"
            disabled={!prices.data}
            slotProps={{ htmlInput: { 'data-testid': 'invoice-line-item-select' } }}
          >
            {(prices.data?.items ?? []).map((item) => (
              <MenuItem key={item.code} value={item.code}>
                {item.name} · {formatCents(item.unitPriceCents, prices.data?.currency ?? invoice.currency)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Qty"
            type="number"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className="quantity"
            size="small"
            error={!validQuantity}
            slotProps={{ htmlInput: { min: 1, step: 1, 'data-testid': 'invoice-line-quantity-input' } }}
          />
          <Button
            type="submit"
            variant="outlined"
            startIcon={<AddIcon />}
            disabled={!code || !validQuantity || busy}
            data-testid="add-invoice-line-button"
          >
            Add line
          </Button>
        </Stack>
      )}

      {error && (
        <Alert severity="error" onClose={() => setError(null)} data-testid="invoice-error">
          {error}
        </Alert>
      )}

      {canVoid && (
        <Stack direction="row" className="actions">
          <Button
            color="error"
            disabled={busy}
            onClick={() => setVoiding(true)}
            data-testid="void-invoice-button"
          >
            Void invoice
          </Button>
          {isDraft && (
            <Button
              variant="contained"
              disabled={busy || invoice.lines.length === 0}
              onClick={() =>
                void run(
                  () => issue.mutateAsync({ path: { id: invoice.id } }),
                  'The invoice could not be issued.',
                )
              }
              data-testid="issue-invoice-button"
            >
              Issue invoice
            </Button>
          )}
        </Stack>
      )}

      <ConfirmDialog
        open={voiding}
        title={`Void ${invoice.number}?`}
        confirmLabel="Void invoice"
        busy={voidInvoice.isPending}
        onConfirm={async () => {
          await voidInvoice.mutateAsync({ path: { id: invoice.id } });
          setVoiding(false);
        }}
        onClose={() => setVoiding(false)}
      />
    </Stack>
  );
}
