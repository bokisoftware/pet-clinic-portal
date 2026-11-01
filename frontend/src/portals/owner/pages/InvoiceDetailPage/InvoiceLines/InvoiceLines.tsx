import './InvoiceLines.css'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableFooter from '@mui/material/TableFooter'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { InvoiceDetail } from '../../../../../api/billing'
import { money } from '../../../lib/invoices'

type Props = { invoice: InvoiceDetail }

export function InvoiceLines({ invoice }: Props) {
  const phone = useMediaQuery('(max-width: 719px)', { noSsr: true })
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
                  {line.quantity} × {money(line.unitPriceCents, invoice.currency)}
                </span>
              </TableCell>
              <TableCell align="right" className="qty">
                {line.quantity}
              </TableCell>
              <TableCell align="right" className="price">
                {money(line.unitPriceCents, invoice.currency)}
              </TableCell>
              <TableCell align="right">{money(line.totalCents, invoice.currency)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow className="total">
            <TableCell colSpan={phone ? 1 : 3} className="total-label">
              Total
            </TableCell>
            <TableCell align="right" data-testid="invoice-total">
              {money(invoice.totalCents, invoice.currency)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </TableContainer>
  )
}
