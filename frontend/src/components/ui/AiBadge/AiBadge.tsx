import './AiBadge.css';
import { useState } from 'react';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Link from '@mui/material/Link';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import SparkIcon from '@mui/icons-material/AutoAwesome';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router';
import { PUBLIC } from '../../../app/paths';
import { AI_FEATURE_INFO } from '../../../lib/aiFeatures';
import { useAiFeature } from '../../../lib/useAiFeature';
import { useAiSettingsHref, useTurnOff } from './AiBadge.hooks';
import type { Props } from './AiBadge.types';

export function AiBadge({ feature, className }: Props) {
  const [open, setOpen] = useState(false);
  const on = useAiFeature(feature);
  const settings = useAiSettingsHref();
  const turnOff = useTurnOff(feature);
  const info = AI_FEATURE_INFO[feature];
  if (!on) return null;
  const close = () => setOpen(false);
  return (
    <ClickAwayListener onClickAway={close}>
      <Tooltip
        open={open}
        onOpen={() => setOpen(true)}
        onClose={close}
        arrow
        describeChild
        enterTouchDelay={0}
        leaveDelay={150}
        slotProps={{ tooltip: { className: 'ai-badge-tip' } }}
        title={
          <span className="ai-badge-text" data-testid="ai-badge-tip">
            <Typography variant="body2" component="span" className="what">
              <strong>{info.label}</strong> is an AI feature. {info.about}
            </Typography>
            <span className="links">
              <Link component={RouterLink} to={PUBLIC.demoAi} onClick={close} data-testid="ai-badge-learn">
                Learn more
              </Link>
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
                  Turn this off
                </Link>
              )}
              {settings && (
                <Link component={RouterLink} to={settings} onClick={close} data-testid="ai-badge-settings">
                  All AI settings
                </Link>
              )}
            </span>
          </span>
        }
      >
        <button
          type="button"
          className={clsx('ai-badge', className)}
          aria-label={`${info.label}: AI feature`}
          onClick={(event) => {
            event.stopPropagation();
            setOpen((value) => !value);
          }}
          data-testid="ai-badge"
          data-feature={feature}
        >
          <SparkIcon fontSize="inherit" aria-hidden="true" />
          AI
        </button>
      </Tooltip>
    </ClickAwayListener>
  );
}
