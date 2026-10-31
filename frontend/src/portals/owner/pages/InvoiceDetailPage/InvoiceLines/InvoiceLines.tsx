import './InvoiceLines.css'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import type { InvoiceDetail } from '../../../../../api/billing'
import { money } from '../../../lib/invoices'

type Props = { invoice: InvoiceDetail }

export function InvoiceLines({ invoice }: Props) {
  return (
    <TableContainer component={Paper} variant="outlined" className="invoice-lines table-scroll">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Item</TableCell>
            <TableCell align="right">Qty</TableCell>
            <TableCell align="right">Price</TableCell>
            <TableCell align="right">Amount</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {invoice.lines.map((line) => (
            <TableRow key={line.id} data-testid="invoice-line">
              <TableCell className="description">{line.description}</TableCell>
              <TableCell align="right">{line.quantity}</TableCell>
              <TableCell align="right">{money(line.unitPriceCents, invoice.currency)}</TableCell>
              <TableCell align="right">{money(line.totalCents, invoice.currency)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow className="total">
            <TableCell colSpan={3}>Total</TableCell>
            <TableCell align="right" data-testid="invoice-total">
              {money(invoice.totalCents, invoice.currency)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>
  )
}
