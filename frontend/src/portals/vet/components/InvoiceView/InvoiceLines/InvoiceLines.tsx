import './InvoiceLines.css';
import IconButton from '@mui/material/IconButton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableFooter from '@mui/material/TableFooter';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import CloseIcon from '@mui/icons-material/Close';
import { formatCents } from '../../../../../utils/format';
import type { InvoiceDetailResponse } from '../../../../../api/generated';

export type Props = {
  invoice: InvoiceDetailResponse;
  busy: boolean;
  onRemove: (lineId: string) => void;
};

export function InvoiceLines({ invoice, busy, onRemove }: Props) {
  const isDraft = invoice.status === 'draft';
  return (
    <TableContainer className="invoice-lines table-scroll">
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
                    onClick={() => onRemove(line.id)}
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
  );
}
