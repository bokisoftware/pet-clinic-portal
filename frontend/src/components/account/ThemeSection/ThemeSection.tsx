import './ThemeSection.css';
import { useId, useSyncExternalStore } from 'react';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useColorScheme } from '@mui/material/styles';
import DarkIcon from '@mui/icons-material/DarkModeOutlined';
import DeviceIcon from '@mui/icons-material/DevicesOutlined';
import LightIcon from '@mui/icons-material/LightModeOutlined';
import CheckIcon from '@mui/icons-material/Check';
import clsx from 'clsx';
import { chooseAccent, currentAccent, subscribeAccent } from '../../../app/appearance';
import { ACCENT_IDS, ACCENTS } from '../../../app/colors';
import { cssVars } from '../../../lib/cssVars';
import { SettingsSection } from '../../ui/SettingsSection';

function isMode(value: unknown): value is Mode {
  return value === 'light' || value === 'dark' || value === 'system';
}

export type Mode = 'light' | 'dark' | 'system';

export function ThemeSection() {
  const { mode, setMode } = useColorScheme();
  const modeId = useId();
  const accentId = useId();
  const accent = useSyncExternalStore(subscribeAccent, currentAccent, currentAccent);
  return (
    <SettingsSection id="appearance" hideTitle title="Appearance">
      <div className="theme-section" data-testid="theme-section">
        <Typography variant="subtitle2" component="h3" id={modeId}>
          Theme
        </Typography>
        <ToggleButtonGroup
          exclusive
          value={mode ?? 'light'}
          onChange={(_event, next: unknown) => {
            if (isMode(next)) setMode(next);
          }}
          aria-labelledby={modeId}
          data-testid="theme-mode"
        >
          <ToggleButton value="light" data-testid="theme-mode-light">
            <LightIcon fontSize="small" /> Light
          </ToggleButton>
          <ToggleButton value="dark" data-testid="theme-mode-dark">
            <DarkIcon fontSize="small" /> Dark
          </ToggleButton>
          <ToggleButton value="system" data-testid="theme-mode-system">
            <DeviceIcon fontSize="small" /> System
          </ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="subtitle2" component="h3" id={accentId}>
          Accent colour
        </Typography>
        <div className="accents" role="radiogroup" aria-labelledby={accentId} data-testid="theme-accents">
          {ACCENT_IDS.map((id) => (
            <Tooltip key={id} title={ACCENTS[id].label}>
              <button
                type="button"
                role="radio"
                aria-checked={id === accent}
                aria-label={ACCENTS[id].label}
                className={clsx('accent', id === accent && 'chosen')}
                ref={cssVars({ '--accent': ACCENTS[id].main })}
                onClick={() => chooseAccent(id)}
                data-testid={`theme-accent-${id}`}
              >
                {id === accent && <CheckIcon fontSize="inherit" />}
              </button>
            </Tooltip>
          ))}
        </div>
      </div>
    </SettingsSection>
  );
}
