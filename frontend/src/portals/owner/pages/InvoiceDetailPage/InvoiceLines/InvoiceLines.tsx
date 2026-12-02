import './InvoiceLines.css';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableFooter from '@mui/material/TableFooter';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { formatCents } from '../../../../../utils/format';
import { usePhone } from '../../../../../hooks/usePhone';
import type { InvoiceDetailResponse } from '../../../../../api/generated';

export type Props = { invoice: InvoiceDetailResponse };

export function InvoiceLines({ invoice }: Props) {
  const phone = usePhone();
  return (
    <TableContainer component={Paper} variant="outlined" className="invoice-lines table-scroll">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Item</TableCell>
            <TableCell align="right" className="qty">
              Qty
            </TableCell>
            <TableCell align="right" className="price">
              Price
            </TableCell>
            <TableCell align="right">Amount</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {invoice.lines.map((line) => (
            <TableRow key={line.id} data-testid="invoice-line">
              <TableCell className="description">
                {line.description}
                <span className="unit">
                  {line.quantity} × {formatCents(line.unitPriceCents, invoice.currency)}
                </span>
              </TableCell>
              <TableCell align="right" className="qty">
                {line.quantity}
              </TableCell>
              <TableCell align="right" className="price">
                {formatCents(line.unitPriceCents, invoice.currency)}
              </TableCell>
              <TableCell align="right">{formatCents(line.totalCents, invoice.currency)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow className="total">
            <TableCell colSpan={phone ? 1 : 3} className="total-label">
              Total
            </TableCell>
            <TableCell align="right" data-testid="invoice-total">
              {formatCents(invoice.totalCents, invoice.currency)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>
  );
}
