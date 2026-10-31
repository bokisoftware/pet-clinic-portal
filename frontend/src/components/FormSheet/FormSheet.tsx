import './FormSheet.css'
import {
  forwardRef,
  useEffect,
  useRef,
  type FormEventHandler,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import Slide from '@mui/material/Slide'
import type { TransitionProps } from '@mui/material/transitions'
import useMediaQuery from '@mui/material/useMediaQuery'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import clsx from 'clsx'

type Props = {
  open: boolean
  title: string
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  submitLabel: string
  submitting: boolean
  submitTestId: string
  className: string
  testId: string
  maxWidth?: 'xs' | 'sm' | 'md'
  children: ReactNode
}

const PHONE_QUERY = '(max-width: 719px)'

let sheetsOpened = 0

const SlideIn = forwardRef(function SlideIn(
  props: TransitionProps & { children: ReactElement },
  ref: Ref<unknown>,
) {
  return <Slide direction="left" ref={ref} {...props} />
})

function useBackGestureCloses(active: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!active) return
    sheetsOpened += 1
    const marker = { formSheet: sheetsOpened }
    window.history.pushState({ ...window.history.state, ...marker }, '')
    const onPopState = () => onCloseRef.current()
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      const state: unknown = window.history.state
      const stillOurs =
        typeof state === 'object' &&
        state !== null &&
        'formSheet' in state &&
        state.formSheet === marker.formSheet
      if (stillOurs) window.history.back()
    }
  }, [active])
}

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
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true })
  useBackGestureCloses(open && phone, onClose)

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
  )
}
