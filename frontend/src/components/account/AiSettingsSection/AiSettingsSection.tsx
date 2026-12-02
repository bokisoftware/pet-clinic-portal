import './AiSettingsSection.css';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router';
import type { AiFeature } from '../../../api/generated';
import {
  getAiSettingsQueryKey,
  updateAiSettingsMutation,
} from '../../../api/generated/@tanstack/react-query.gen';
import { errorMessage } from '../../../api/problems';
import { PUBLIC } from '../../../app/paths';
import { AI_FEATURE_INFO } from '../../../lib/aiFeatures';
import { useAiSettings } from '../../../hooks/useAiFeature';
import { QueryView } from '../../ui/QueryView';
import { SettingsSection } from '../../ui/SettingsSection';
import type { AiSettingsScope } from '../../../api/generated';

const SCOPE_NOTE: Record<AiSettingsScope, ScopeNote> = {
  clinic: {
    can: 'For every vet of the clinic.',
    cannot: 'A clinic manager sets these for every vet of the clinic.',
  },
  personal: {
    can: 'For your account only.',
    cannot: 'These are set for your account.',
  },
};

type ScopeNote = { can: string; cannot: string };

export function AiSettingsSection() {
  const settings = useAiSettings();
  const queryClient = useQueryClient();
  const save = useMutation({
    ...updateAiSettingsMutation(),
    onSuccess: (saved) => queryClient.setQueryData(getAiSettingsQueryKey(), saved),
  });
  const features = settings.data?.features ?? [];
  const canChange = settings.data?.canChange === true && !save.isPending;
  const anyOn = features.some((feature) => feature.on);

  function set(off: AiFeature[]) {
    save.mutate({ body: { off } });
  }

  function toggle(key: AiFeature, on: boolean) {
    const off = features.filter((feature) => (feature.key === key ? !on : !feature.on));
    set(off.map((feature) => feature.key));
  }

  return (
    <SettingsSection
      id="ai"
      hideTitle
      title="AI features"
      actions={
        settings.data?.canChange ? (
          <Button
            size="small"
            variant="outlined"
            disabled={save.isPending}
            onClick={() => set(anyOn ? features.map((feature) => feature.key) : [])}
            data-testid="ai-all-button"
          >
            {anyOn ? 'Turn all off' : 'Turn all on'}
          </Button>
        ) : undefined
      }
    >
      <div className="ai-settings-section" data-testid="ai-settings-section">
        <QueryView
          query={settings}
          loading="Loading AI features"
          error="The AI features could not be loaded."
        >
          {(loaded) => (
            <>
              <Typography variant="body2" className="hint" data-testid="ai-scope-note">
                {SCOPE_NOTE[loaded.scope][loaded.canChange ? 'can' : 'cannot']}{' '}
                <Link
                  component={RouterLink}
                  to={PUBLIC.demoAi}
                  underline="always"
                  data-testid="ai-learn-more"
                >
                  How AI works here
                </Link>
              </Typography>
              {save.isError && (
                <Alert severity="error" data-testid="ai-settings-error">
                  {errorMessage(save.error, 'The change was not saved. Try again.')}
                </Alert>
              )}
              <ul className="features">
                {loaded.features.map((feature) => (
                  <li key={feature.key} className="feature" data-testid={`ai-feature-${feature.key}`}>
                    <Stack className="text">
                      <Tooltip title={AI_FEATURE_INFO[feature.key].about} placement="top-start">
                        <Typography variant="body1" component="span" id={`ai-${feature.key}`}>
                          {AI_FEATURE_INFO[feature.key].label}
                        </Typography>
                      </Tooltip>
                    </Stack>
                    <Switch
                      checked={feature.on}
                      disabled={!canChange}
                      onChange={(_event, checked) => toggle(feature.key, checked)}
                      slotProps={{ input: { 'aria-labelledby': `ai-${feature.key}` } }}
                      data-testid={`ai-switch-${feature.key}`}
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </QueryView>
      </div>
    </SettingsSection>
  );
}
