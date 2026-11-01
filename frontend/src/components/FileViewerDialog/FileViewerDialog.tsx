import './FileViewerDialog.css'
import { useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/DownloadOutlined'
import ZoomInIcon from '@mui/icons-material/ZoomIn'
import ZoomOutIcon from '@mui/icons-material/ZoomOut'
import { cssVars } from '../../lib/cssVars'
import { ErrorState } from '../ErrorState'

type Props = {
  open: boolean
  title: string
  subtitle?: string | undefined
  kind: 'image' | 'pdf'
  load: () => Promise<string>
  filename: string
  onClose: () => void
}

const PHONE_QUERY = '(max-width: 719px)'
const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3]

export function FileViewerDialog({ open, title, subtitle, kind, load, filename, onClose }: Props) {
  const phone = useMediaQuery(PHONE_QUERY, { noSsr: true })
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [zoom, setZoom] = useState(2)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!open) return
    let current = true
    let created: string | null = null
    setUrl(null)
    setFailed(false)
    setZoom(2)
    load().then(
      (loaded) => {
        created = loaded
        if (current) setUrl(loaded)
        else URL.revokeObjectURL(loaded)
      },
      () => current && setFailed(true),
    )
    return () => {
      current = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [open, load, attempt])

  const zoomRef = cssVars({ '--zoom': String(ZOOMS[zoom]) })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={phone}
      fullWidth
      maxWidth="lg"
      className="file-viewer-dialog"
      data-testid="file-viewer"
    >
      <Stack direction="row" className="bar">
        <Stack className="titles">
          <Typography variant="subtitle1" component="h2" noWrap>
            {title}
          </Typography>
          {subtitle && (
            <Typography variant="caption" className="subtitle" noWrap>
              {subtitle}
            </Typography>
          )}
        </Stack>
        <Stack direction="row" className="tools">
          {kind === 'image' && (
            <>
              <Tooltip title="Zoom out">
                <span>
                  <IconButton
                    aria-label="Zoom out"
                    disabled={zoom === 0}
                    onClick={() => setZoom((z) => z - 1)}
                  >
                    <ZoomOutIcon />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Zoom in">
                <span>
                  <IconButton
                    aria-label="Zoom in"
                    disabled={zoom === ZOOMS.length - 1}
                    onClick={() => setZoom((z) => z + 1)}
                    data-testid="zoom-in"
                  >
                    <ZoomInIcon />
                  </IconButton>
                </span>
              </Tooltip>
            </>
          )}
          <Button
            component="a"
            href={url ?? undefined}
            download={filename}
            disabled={!url}
            startIcon={<DownloadIcon />}
            data-testid="viewer-download"
          >
            Download
          </Button>
          <IconButton aria-label="Close" onClick={onClose} data-testid="viewer-close">
            <CloseIcon />
          </IconButton>
        </Stack>
      </Stack>
      <Box className="stage" ref={zoomRef}>
        {!url && !failed && <Skeleton variant="rectangular" className="loading" />}
        {failed && (
          <ErrorState message="This file could not be opened." onRetry={() => setAttempt((n) => n + 1)} />
        )}
        {url && kind === 'image' && <Box component="img" src={url} alt={title} className="image" />}
        {url && kind === 'pdf' && <Box component="iframe" src={url} title={title} className="pdf" />}
      </Box>
    </Dialog>
  )
}
