import './ThemeSection.css';
import { useId, useSyncExternalStore } from 'react';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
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
import { isMode } from './ThemeSection.helpers';

export function ThemeSection() {
  const { mode, setMode } = useColorScheme();
  const modeId = useId();
  const accentId = useId();
  const accent = useSyncExternalStore(subscribeAccent, currentAccent, currentAccent);
  return (
    <SettingsSection id="appearance" title="Appearance">
      <div className="theme-section" data-testid="theme-section">
        <Typography variant="subtitle2" component="h3" id={modeId}>
          Theme
        </Typography>
        <ToggleButtonGroup
          exclusive
          value={mode ?? 'system'}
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
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={id === accent}
              className={clsx('accent', id === accent && 'chosen')}
              ref={cssVars({ '--accent': ACCENTS[id].main })}
              onClick={() => chooseAccent(id)}
              data-testid={`theme-accent-${id}`}
            >
              <span className="swatch" aria-hidden="true">
                {id === accent && <CheckIcon fontSize="inherit" />}
              </span>
              {ACCENTS[id].label}
            </button>
          ))}
        </div>
        <Typography variant="body2" className="hint">
          Saved on this device.
        </Typography>
      </div>
    </SettingsSection>
  );
}
