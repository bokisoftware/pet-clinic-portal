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
import { usePhone } from '../../../hooks/usePhone';
import type { FormEventHandler, ReactElement, ReactNode } from 'react';
import type { TransitionProps } from '@mui/material/transitions';
import { createElement, forwardRef, type Ref } from 'react';
import Slide from '@mui/material/Slide';
import { useEffect, useEffectEvent, useId } from 'react';

const SlideIn = forwardRef(function SlideFromRight(props: SlideInProps, ref: Ref<unknown>) {
  return createElement(Slide, { direction: 'left', ref, ...props });
});

const mounted = new Set<string>();

function useBackGestureCloses(active: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose);
  const sheetId = useId();

  useEffect(() => {
    if (!active) return;
    const ours = () => {
      const state: unknown = window.history.state;
      return (
        typeof state === 'object' && state !== null && 'formSheet' in state && state.formSheet === sheetId
      );
    };
    mounted.add(sheetId);
    if (!ours()) window.history.pushState({ ...window.history.state, formSheet: sheetId }, '');
    const onPopState = () => close();
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      mounted.delete(sheetId);
      queueMicrotask(() => {
        if (!mounted.has(sheetId) && ours()) window.history.back();
      });
    };
  }, [active, sheetId]);
}

export type Props = {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitLabel: string;
  submitting: boolean;
  submitTestId: string;
  className: string;
  testId: string;
  maxWidth?: 'xs' | 'sm' | 'md';
  children: ReactNode;
};

type SlideInProps = TransitionProps & { children: ReactElement };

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
