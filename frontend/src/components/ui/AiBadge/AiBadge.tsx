import './AiBadge.css';
import { useState } from 'react';
import Link from '@mui/material/Link';
import Popover from '@mui/material/Popover';
import Typography from '@mui/material/Typography';
import SparkIcon from '@mui/icons-material/AutoAwesomeOutlined';
import clsx from 'clsx';
import { Link as RouterLink } from 'react-router';
import { AI_FEATURE_INFO } from '../../../lib/aiFeatures';
import { useAiFeature } from '../../../hooks/useAiFeature';
import type { AiFeature } from '../../../api/generated';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getAiSettingsQueryKey,
  updateAiSettingsMutation,
} from '../../../api/generated/@tanstack/react-query.gen';
import { useAuth } from '../../../auth/useAuth';
import { useAiSettings } from '../../../hooks/useAiFeature';
import { adminPath, ownerPath, vetPath } from '../../../app/paths';

const AI_SETTINGS_ANCHOR = 'ai';

function useAiSettingsHref(): string | null {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'vet') return `${vetPath.settings()}?tab=${AI_SETTINGS_ANCHOR}`;
  if (user.role === 'admin') return `${adminPath.settings()}?tab=${AI_SETTINGS_ANCHOR}`;
  return user.clinicSlug ? `${ownerPath.account(user.clinicSlug)}?tab=${AI_SETTINGS_ANCHOR}` : null;
}

function useTurnOff(feature: AiFeature): (() => void) | null {
  const settings = useAiSettings();
  const queryClient = useQueryClient();
  const save = useMutation({
    ...updateAiSettingsMutation(),
    onSuccess: (saved) => queryClient.setQueryData(getAiSettingsQueryKey(), saved),
  });
  const loaded = settings.data;
  if (!loaded?.canChange) return null;
  return () => {
    const off = loaded.features.filter((item) => !item.on || item.key === feature).map((item) => item.key);
    save.mutate({ body: { off } });
  };
}

export type Props = { feature: AiFeature; className?: string | undefined };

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
