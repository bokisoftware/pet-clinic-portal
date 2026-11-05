import type { AdminClinic, Clinic } from '../../../../api/generated';
import type { TabItem } from '../../../../components/TabBar/TabBar.types';
import type { View } from './ClinicsPage.types';
import { toShortId } from '../../../../lib/ids';

export function tabsFor(clinics: AdminClinic[] | undefined): TabItem<View>[] {
  const demo = clinics?.filter((clinic) => clinic.demoSandbox).length;
  const real = clinics === undefined || demo === undefined ? undefined : clinics.length - demo;
  return [
    { value: 'clinics', label: real === undefined ? 'Clinics' : `Clinics (${real})`, testId: 'clinics-tab' },
    {
      value: 'demo',
      label: demo === undefined ? 'Demo clinics' : `Demo clinics (${demo})`,
      testId: 'demo-clinics-tab',
    },
  ];
}

export function clinicHref(clinic: Clinic): string {
  return `/admin/clinics/${toShortId(clinic.id)}`;
}
