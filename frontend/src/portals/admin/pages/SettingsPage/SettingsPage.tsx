import './SettingsPage.css';
import { useAuth } from '../../../../auth/useAuth';
import Box from '@mui/material/Box';
import { AiSettingsSection } from '../../../../components/account/AiSettingsSection';
import { ThemeSection } from '../../../../components/account/ThemeSection';
import { TutorialSection } from '../../../../components/account/TutorialSection';
import { SettingsTabs } from '../../../../components/ui/SettingsTabs';
import { PageHeader } from '../../../../components/ui/PageHeader';

export function SettingsPage() {
  const { user } = useAuth();
  return (
    <Box component="section" className="admin-settings-page" data-testid="admin-settings-page">
      <PageHeader title="Settings" />
      <SettingsTabs
        label="Settings"
        tabs={[
          {
            value: 'appearance',
            label: 'Appearance',
            testId: 'settings-tab-appearance',
            content: <ThemeSection />,
          },
          { value: 'ai', label: 'AI features', testId: 'settings-tab-ai', content: <AiSettingsSection /> },
          ...(user?.demo
            ? []
            : [
                {
                  value: 'guide',
                  label: 'Guide',
                  testId: 'settings-tab-guide',
                  content: <TutorialSection portal="admin" />,
                },
              ]),
        ]}
      />
    </Box>
  );
}
