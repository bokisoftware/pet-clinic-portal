import { describe, expect, it } from 'vitest';
import { ValidationError } from '../http/errors.js';
import { assertStrongPassword, judgePassword } from './password-policy.js';

describe('password policy', () => {
  it('refuses repeats, sequences, common passwords and the person’s own details', () => {
    for (const weak of ['aaaaaaaaaa', '1234567890', 'password123', 'qwertyuiop', 'Passw0rd!!'])
      expect(judgePassword(weak).strong, weak).toBe(false);
    expect(judgePassword('riverside-vets', ['Bridge Street Vets', 'mary@riverside.test']).strong).toBe(false);
    expect(() => assertStrongPassword('aaaaaaaaaa', 'password')).toThrow(ValidationError);
  });

  it('accepts a passphrase and says why a weak one fails', () => {
    expect(judgePassword('tall-otter-sails-42').strong).toBe(true);
    expect(() => assertStrongPassword('tall-otter-sails-42', 'password')).not.toThrow();
    expect(judgePassword('aaaaaaaaaa').advice.length).toBeGreaterThan(10);
  });
});
