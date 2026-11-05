import './InvoiceSheet.css';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloseIcon from '@mui/icons-material/Close';
import clsx from 'clsx';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../components/ui/LoadingState';
import { InvoiceView } from '../../../components/InvoiceView';
import { PdfButton } from '../../../../../components/files/PdfButton';
import { usePhone } from '../../../../../lib/usePhone';
import { useQuery } from '@tanstack/react-query';
import {
  getInvoiceOptions,
  getInvoicePdfOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './InvoiceSheet.types';

export function InvoiceSheet({ invoiceId, onClose }: Props) {
  const phone = usePhone();
  const invoice = useQuery({
    ...getInvoiceOptions({ path: { id: invoiceId ?? '' } }),
    enabled: invoiceId !== null,
  });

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
            pdf={getInvoicePdfOptions({ path: { invoice_id: invoiceId } })}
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
  );
}
