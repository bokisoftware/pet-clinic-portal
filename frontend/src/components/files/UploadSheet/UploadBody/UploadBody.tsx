import '@uppy/core/css/style.min.css';
import '@uppy/dashboard/css/style.min.css';
import '@uppy/image-editor/css/style.min.css';
import './UploadBody.css';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import { useColorScheme } from '@mui/material/styles';
import Dashboard from '@uppy/react/dashboard';
import { useAuth } from '../../../../auth/useAuth';
import { usePhone } from '../../../../hooks/usePhone';
import { DEMO_REFUSAL } from '../UploadSheet';
import { createUppy, uploaded } from '../UploadSheet.helpers';
import type { UploadOutcome } from '../UploadSheet';
import type { UploadTarget } from '../UploadSheet';

export type Props = UploadTarget & { onDone: () => void };

export function UploadBody({ onDone, ...target }: Props) {
  const { user } = useAuth();
  const phone = usePhone();
  const { mode, systemMode } = useColorScheme();
  const [refused, setRefused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uppy] = useState(() =>
    createUppy(target, {
      demo: user?.demo === true,
      onRefused: () => setRefused(true),
      onError: setError,
    }),
  );
  useEffect(() => () => uppy.cancelAll(), [uppy]);
  useEffect(() => {
    const onComplete = (result: UploadOutcome) => {
      if (uploaded(result)) onDone();
    };
    uppy.on('complete', onComplete);
    return () => {
      uppy.off('complete', onComplete);
    };
  }, [uppy, onDone]);

  return (
    <div className="upload-body">
      {refused && (
        <Alert severity="warning" data-testid="demo-upload-refused">
          {DEMO_REFUSAL[target.kind ?? 'image']}
        </Alert>
      )}
      {error && (
        <Alert severity="error" onClose={() => setError(null)} data-testid="upload-error">
          {error}
        </Alert>
      )}
      <Dashboard
        uppy={uppy}
        width="100%"
        height={phone ? 420 : 360}
        theme={(mode === 'system' ? systemMode : mode) === 'dark' ? 'dark' : 'light'}
        proudlyDisplayPoweredByUppy={false}
        showLinkToFileUploadResult={false}
        autoOpen={target.crop ? 'imageEditor' : null}
        plugins={target.crop ? ['ImageEditor'] : []}
      />
    </div>
  );
}
