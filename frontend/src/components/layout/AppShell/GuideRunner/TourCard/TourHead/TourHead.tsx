import './TourHead.css';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import type { MouseEventHandler, ReactNode } from 'react';

export type Props = {
  titleId: string;
  title: ReactNode;
  onClose: MouseEventHandler<HTMLElement>;
};

export function TourHead({ titleId, title, onClose }: Props) {
  return (
    <Stack direction="row" className="tour-head">
      <Typography id={titleId} variant="subtitle1" component="h2" className="tour-title">
        {title}
      </Typography>
      <IconButton size="small" aria-label="Close the guide" onClick={onClose} data-testid="tour-close">
        <CloseIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}
