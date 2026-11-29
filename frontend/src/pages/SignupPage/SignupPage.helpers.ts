import type { SignUpClinicBody } from '../../api/generated';

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function prepared(values: SignUpClinicBody, withPassword: boolean): SignUpClinicBody {
  const { password, ...rest } = values;
  return {
    ...rest,
    ...(withPassword ? { password: password ?? '' } : {}),
    clinicName: values.clinicName.trim(),
    address: values.address.trim(),
    displayName: values.displayName.trim(),
    email: values.email.trim(),
  };
}
