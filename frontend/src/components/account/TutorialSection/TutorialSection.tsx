import './TutorialSection.css';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import TourIcon from '@mui/icons-material/TourOutlined';
import { requestTour } from '../../../lib/tours';
import { SettingsSection } from '../../ui/SettingsSection';
import type { Props } from './TutorialSection.types';

export function TutorialSection({ portal }: Props) {
  return (
    <SettingsSection id="tutorial" title="Tutorial">
      <div className="tutorial-section">
        <Typography variant="body2" className="hint">
          A short tour of this portal, one screen at a time.
        </Typography>
        <Button
          variant="outlined"
          startIcon={<TourIcon />}
          onClick={() => requestTour(portal)}
          data-testid="restart-tutorial-button"
        >
          Restart the tour
        </Button>
      </div>
    </SettingsSection>
  );
}
