import './AiBadge.css';
import { useState } from 'react';
import Link from '@mui/material/Link';
import Popover from '@mui/material/Popover';
import Typography from '@mui/material/Typography';
import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router';
import { AI_FEATURE_INFO } from '../../../lib/aiFeatures';
import { useAiFeature } from '../../../lib/useAiFeature';
import { useAiSettingsHref, useTurnOff } from './AiBadge.hooks';
import type { Props } from './AiBadge.types';

export function AiBadge({ feature, className }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const on = useAiFeature(feature);
  const settings = useAiSettingsHref();
  const turnOff = useTurnOff(feature);
  const info = AI_FEATURE_INFO[feature];
  if (!on) return null;
  const close = () => setAnchor(null);
  return (
    <>
      <button
        type="button"
        className={clsx('ai-badge', className)}
        aria-label={`${info.label}: AI feature`}
        aria-expanded={anchor !== null}
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
        }}
        data-testid="ai-badge"
        data-feature={feature}
      >
        <SparkIcon fontSize="inherit" aria-hidden="true" />
      </button>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={close}
        onClick={(event) => event.stopPropagation()}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { className: 'ai-badge-tip' } }}
      >
        <span className="ai-badge-text" data-testid="ai-badge-tip">
          <Typography variant="body2" component="span" className="what">
            <strong>{info.label}.</strong> {info.about}
          </Typography>
          <span className="links">
            {turnOff && (
              <Link
                component="button"
                type="button"
                onClick={() => {
                  close();
                  turnOff();
                }}
                data-testid="ai-badge-off"
              >
                Turn off
              </Link>
            )}
            {settings && (
              <Link component={RouterLink} to={settings} onClick={close} data-testid="ai-badge-settings">
                Settings
              </Link>
            )}
          </span>
        </span>
      </Popover>
    </>
  );
}
