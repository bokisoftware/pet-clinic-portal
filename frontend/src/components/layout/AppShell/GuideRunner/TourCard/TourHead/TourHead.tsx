import './TourHead.css';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import LessIcon from '@mui/icons-material/ExpandMore';
import MoreIcon from '@mui/icons-material/ExpandLess';
import type { Props } from './TourHead.types';

export function TourHead({ titleId, title, foldable, small, onFold, onClose }: Props) {
  return (
    <Stack direction="row" className="tour-head">
      <Typography id={titleId} variant="subtitle1" component="h2" className="tour-title">
        {title}
      </Typography>
      {foldable && (
        <IconButton
          size="small"
          aria-label={small ? 'Show the step' : 'Hide the step'}
          aria-expanded={!small}
          onClick={onFold}
          data-testid="tour-fold"
        >
          {small ? <MoreIcon fontSize="small" /> : <LessIcon fontSize="small" />}
        </IconButton>
      )}
      {!small && (
        <IconButton size="small" aria-label="Close the guide" onClick={onClose} data-testid="tour-close">
          <CloseIcon fontSize="small" />
        </IconButton>
      )}
    </Stack>
  );
}
