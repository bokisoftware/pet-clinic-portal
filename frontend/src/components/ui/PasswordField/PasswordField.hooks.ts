import { useEffect, useState } from 'react';
import { judgePassword } from '../../../lib/passwordStrength';
import type { PasswordVerdict } from '../../../lib/passwordStrength.types';
import type { Judged } from './PasswordField.types';

export function usePasswordVerdict(password: string, related: readonly string[]): PasswordVerdict | null {
  const [verdict, setVerdict] = useState<Judged | null>(null);
  const key = related.join('\n');

  useEffect(() => {
    if (password === '') return;
    let current = true;
    void judgePassword(password, key.split('\n')).then((judged) => {
      if (current) setVerdict({ of: password, verdict: judged });
    });
    return () => {
      current = false;
    };
  }, [password, key]);

  return password !== '' && verdict?.of === password ? verdict.verdict : null;
}
