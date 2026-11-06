import './FormSheet.css';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import clsx from 'clsx';
import { usePhone } from '../../../lib/usePhone';
import type { Props } from './FormSheet.types';
import { useBackGestureCloses } from './FormSheet.hooks';
import { SlideIn } from './FormSheet.helpers';

export function FormSheet({
  open,
  title,
  onClose,
  onSubmit,
  submitLabel,
  submitting,
  submitTestId,
  className,
  testId,
  maxWidth = 'sm',
  children,
}: Props) {
  const phone = usePhone();
  useBackGestureCloses(open && phone, onClose);

  return (
    <Dialog
      className={clsx('form-sheet', className, phone && 'phone')}
      open={open}
      onClose={onClose}
      fullWidth
      fullScreen={phone}
      maxWidth={maxWidth}
      slots={phone ? { transition: SlideIn } : {}}
      data-testid={testId}
    >
      <form className="sheet-form" onSubmit={onSubmit} noValidate>
        {phone ? (
          <Stack direction="row" className="sheet-bar">
            <IconButton edge="start" onClick={onClose} aria-label="Back" data-testid="cancel-button">
              <ArrowBackIcon />
            </IconButton>
            <Typography component="h2" className="sheet-title" noWrap>
              {title}
            </Typography>
            <Button
              type="submit"
              variant="contained"
              size="small"
              disabled={submitting}
              data-testid={submitTestId}
            >
              {submitLabel}
            </Button>
          </Stack>
        ) : (
          <DialogTitle>{title}</DialogTitle>
        )}
        <DialogContent className="content">{children}</DialogContent>
        {!phone && (
          <DialogActions className="actions">
            <Button onClick={onClose} data-testid="cancel-button">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={submitting} data-testid={submitTestId}>
              {submitLabel}
            </Button>
          </DialogActions>
        )}
      </form>
    </Dialog>
  );
}
