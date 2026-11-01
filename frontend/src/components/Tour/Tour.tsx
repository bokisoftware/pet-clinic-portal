import './Tour.css'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CloseIcon from '@mui/icons-material/Close'
import clsx from 'clsx'
import { cssVars } from '../../lib/cssVars'
import type { TourStep } from '../../lib/tours'

type Props = {
  steps: TourStep[]
  index: number
  onIndex: (index: number) => void
  onFinish: () => void
  onSkip: () => void
  placement?: 'right' | 'bottom'
}

type Box = { top: number; left: number; width: number; height: number }

const FIND_ATTEMPTS = 20
const FIND_INTERVAL_MS = 50
const SPOTLIGHT_PAD = 4

function boxOf(element: Element | null): Box | null {
  if (!element) return null
  const rect = element.getBoundingClientRect()
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
}

export function Tour({ steps, index, onIndex, onFinish, onSkip, placement = 'right' }: Props) {
  const step = steps[index]
  const titleId = useId()
  const bodyId = useId()
  const card = useRef<HTMLDivElement | null>(null)
  const [anchor, setAnchor] = useState<Element | null>(null)
  const [box, setBox] = useState<Box | null>(null)
  const last = index === steps.length - 1

  useEffect(() => {
    setAnchor(null)
    setBox(null)
    if (!step?.target) return
    const selector = step.target
    let attempts = 0
    const timer = window.setInterval(() => {
      attempts += 1
      const found = [...document.querySelectorAll(selector)].find((el) => el.getClientRects().length > 0)
      if (found || attempts >= FIND_ATTEMPTS) {
        window.clearInterval(timer)
        if (found) {
          found.scrollIntoView?.({ block: 'nearest' })
          setAnchor(found)
          setBox(boxOf(found))
        }
      }
    }, FIND_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [step?.target])

  useEffect(() => {
    card.current?.focus()
  }, [index, anchor])

  useEffect(() => {
    function onEscape(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onSkip()
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [onSkip])

  if (!step) return null

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight' && !last) onIndex(index + 1)
    else if (event.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
  }

  const content = (
    <Paper
      ref={card}
      elevation={8}
      className="tour-card"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      data-testid="tour-card"
    >
      <Stack direction="row" className="tour-head">
        <Typography id={titleId} variant="subtitle1" component="h2" className="tour-title">
          {step.title}
        </Typography>
        <IconButton size="small" aria-label="Close the tour" onClick={onSkip} data-testid="tour-close">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Typography id={bodyId} variant="body2" className="tour-body">
        {step.body}
      </Typography>
      <Stack direction="row" className="tour-foot">
        <Stack
          direction="row"
          className="tour-dots"
          aria-label={`Step ${index + 1} of ${steps.length}`}
          role="img"
        >
          {steps.map((s, i) => (
            <span key={s.title} className={clsx('tour-dot', i === index && 'current')} />
          ))}
        </Stack>
        <Button size="small" onClick={onSkip} data-testid="tour-skip">
          Skip
        </Button>
        {index > 0 && (
          <Button size="small" onClick={() => onIndex(index - 1)} data-testid="tour-back">
            Back
          </Button>
        )}
        <Button
          size="small"
          variant="contained"
          onClick={() => (last ? onFinish() : onIndex(index + 1))}
          data-testid="tour-next"
        >
          {last ? 'Done' : 'Next'}
        </Button>
      </Stack>
    </Paper>
  )

  return (
    <div className="tour" data-testid="tour">
      {box && (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          ref={cssVars({
            '--tour-top': `${box.top - SPOTLIGHT_PAD}px`,
            '--tour-left': `${box.left - SPOTLIGHT_PAD}px`,
            '--tour-width': `${box.width + 2 * SPOTLIGHT_PAD}px`,
            '--tour-height': `${box.height + 2 * SPOTLIGHT_PAD}px`,
          })}
        />
      )}
      {anchor ? (
        <Popper
          open
          anchorEl={anchor}
          placement={placement}
          className="tour-popper"
          modifiers={[{ name: 'flip', enabled: true }]}
        >
          {content}
        </Popper>
      ) : (
        <div className="tour-centre">{content}</div>
      )}
    </div>
  )
}
