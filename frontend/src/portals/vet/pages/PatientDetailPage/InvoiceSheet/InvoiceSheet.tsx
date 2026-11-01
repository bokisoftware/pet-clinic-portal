import './InvoiceSheet.css'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CloseIcon from '@mui/icons-material/Close'
import clsx from 'clsx'
import { useInvoice } from '../../../../../api/hooks/useInvoices'
import { ErrorState } from '../../../../../components/ErrorState'
import { LoadingState } from '../../../../../components/LoadingState'
import { InvoiceView } from '../../../components/InvoiceView'
import { invoicePdf } from '../../../../../api/hooks/useDocuments'
import { PdfButton } from '../../../../../components/PdfButton'

type Props = { invoiceId: string | null; onClose: () => void }

const PHONE_QUERY = '(max-width: 719px)'

export function InvoiceSheet({ invoiceId, onClose }: Props) {
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true })
  const invoice = useInvoice(invoiceId)

  return (
    <Dialog
      className={clsx('invoice-sheet', phone && 'phone')}
      open={invoiceId !== null}
      onClose={onClose}
      fullWidth
      fullScreen={phone}
      maxWidth="sm"
      data-testid="invoice-sheet"
    >
      <Stack direction="row" className="sheet-bar">
        {phone && (
          <IconButton edge="start" onClick={onClose} aria-label="Back" data-testid="close-invoice-button">
            <ArrowBackIcon />
          </IconButton>
        )}
        <Typography component="h2" className="sheet-title" noWrap>
          {invoice.data?.number ?? 'Invoice'}
        </Typography>
        {invoiceId && invoice.data && (
          <PdfButton
            variant="text"
            label="PDF"
            title={`Invoice ${invoice.data.number}`}
            filename={`invoice-${invoice.data.number}.pdf`}
            load={() => invoicePdf(invoiceId)}
            testId="invoice-pdf-button"
          />
        )}
        {!phone && (
          <IconButton edge="end" onClick={onClose} aria-label="Close" data-testid="close-invoice-button">
            <CloseIcon />
          </IconButton>
        )}
      </Stack>
      <DialogContent className="content">
        {invoice.isPending && <LoadingState label="Loading invoice" />}
        {invoice.isError && (
          <ErrorState message="This invoice could not be loaded." onRetry={() => void invoice.refetch()} />
        )}
        {invoice.data && <InvoiceView invoice={invoice.data} showNumber={false} />}
      </DialogContent>
    </Dialog>
  )
}
