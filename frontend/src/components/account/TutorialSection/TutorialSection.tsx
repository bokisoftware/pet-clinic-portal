import './TutorialSection.css';
import Typography from '@mui/material/Typography';
import { TutorialList } from '../../ui/TutorialList';
import { SettingsSection } from '../../ui/SettingsSection';
import { type Portal } from '../../../api/generated';

export type Props = { portal: Portal };

export function TutorialSection(_props: Props) {
  return (
    <SettingsSection id="tutorial" title="Guide">
      <div className="tutorial-section">
        <Typography variant="body2" className="hint">
          Walkthroughs that take you through this portal, screen by screen.
        </Typography>
        <TutorialList />
      </div>
    </SettingsSection>
  );
}
