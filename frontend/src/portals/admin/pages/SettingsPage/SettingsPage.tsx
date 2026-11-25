import './SettingsPage.css';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { AiSettingsSection } from '../../../../components/account/AiSettingsSection';
import { ThemeSection } from '../../../../components/account/ThemeSection';
import { TutorialSection } from '../../../../components/account/TutorialSection';
import { PageHeader } from '../../../../components/ui/PageHeader';

export function SettingsPage() {
  return (
    <Box component="section" className="admin-settings-page" data-testid="admin-settings-page">
      <PageHeader title="Settings" />
      <Stack className="sections">
        <ThemeSection />
        <AiSettingsSection />
        <TutorialSection portal="admin" />
      </Stack>
    </Box>
  );
}
