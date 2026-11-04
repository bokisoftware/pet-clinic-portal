import './PortalTour.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { saveDemoTutorial } from '../../api/generated/portal';
import {
  getDemoSessionOptions,
  getDemoSessionQueryKey,
} from '../../api/generated/portal/@tanstack/react-query.gen';
import { useAuth } from '../../auth/useAuth';
import { onTourRequest, stepsFor, type TourPortal } from '../../lib/tours';
import { Tour } from '../Tour';

type Props = {
  portal: TourPortal;
  phone: boolean;
  onMenu: (open: boolean) => void;
  onActive: (active: boolean) => void;
};

export function PortalTour({ portal, phone, onMenu, onActive }: Props) {
  const { user } = useAuth();
  const demo = user?.demo === true;
  const session = useQuery({ ...getDemoSessionOptions(), enabled: demo });
  const queryClient = useQueryClient();
  const manager = user?.role === 'vet' && user.isManager;
  const steps = useMemo(() => stepsFor(portal, demo, manager), [portal, demo, manager]);
  const [index, setIndex] = useState<number | null>(null);
  const decided = useRef<string | null>(null);
  const userId = user?.id ?? '';

  useEffect(() => onTourRequest((requested) => requested === portal && setIndex(0)), [portal]);

  useEffect(() => {
    const key = `${portal}:${userId}`;
    if (!userId || !demo || decided.current === key) return;
    if (!session.data) return;
    decided.current = key;
    if (!session.data.tutorial[portal]) setIndex(0);
  }, [portal, userId, demo, session.data]);

  useEffect(() => onActive(index !== null), [index, onActive]);

  const step = index === null ? undefined : steps[index];
  useEffect(() => {
    if (phone) onMenu(step?.inMenu === true);
  }, [phone, step, onMenu]);

  async function close(state: 'finished' | 'skipped') {
    setIndex(null);
    if (phone) onMenu(false);
    if (!demo) return;
    await saveDemoTutorial({ path: { portal }, body: { state } }).catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: getDemoSessionQueryKey() });
  }

  if (index === null) return null;
  return (
    <div className="portal-tour">
      <Tour
        steps={steps}
        index={index}
        onIndex={setIndex}
        onFinish={() => void close('finished')}
        onSkip={() => void close('skipped')}
        docked={phone}
      />
    </div>
  );
}
