import type { SignUpClinicBody } from '../../api/generated';

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function trimmed(values: SignUpClinicBody): SignUpClinicBody {
  return {
    ...values,
    clinicName: values.clinicName.trim(),
    address: values.address.trim(),
    displayName: values.displayName.trim(),
    email: values.email.trim(),
  };
}
