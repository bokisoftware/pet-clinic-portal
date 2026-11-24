import { describe, expect, it } from 'vitest';
import {
  adminScope,
  assertClinicScope,
  clinicFor,
  DEMO_BLOCKED,
  forbidInDemo,
  isDemoAdmin,
  type Actor,
} from './actor.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../http/errors.js';

const OWN = '00000000-0000-4000-8000-000000000c01';
const OTHER = '00000000-0000-4000-8000-000000000c02';
const realAdmin: Actor = { sub: 'a', role: 'admin' };
const demoAdmin: Actor = { sub: 'd', role: 'admin', clinicId: OWN, demo: 'session' };
const demoVet: Actor = { sub: 'v', role: 'vet', clinicId: OWN, demo: 'session' };

describe('admin clinic scope', () => {
  it('tells a demo admin from a real admin and a demo vet', () => {
    expect(isDemoAdmin(demoAdmin)).toBe(true);
    expect(isDemoAdmin(realAdmin)).toBe(false);
    expect(isDemoAdmin(demoVet)).toBe(false);
  });

  it('leaves a real admin platform-wide and pins a demo admin to its clinic', () => {
    expect(adminScope(realAdmin, undefined)).toBeUndefined();
    expect(adminScope(realAdmin, OTHER)).toBe(OTHER);
    expect(adminScope(demoAdmin, undefined)).toBe(OWN);
    expect(adminScope(demoAdmin, OWN)).toBe(OWN);
    expect(() => adminScope(demoAdmin, OTHER)).toThrow(NotFoundError);
    expect(() => assertClinicScope(demoAdmin, OTHER)).toThrow(NotFoundError);
    expect(() => assertClinicScope(realAdmin, OTHER)).not.toThrow();
  });

  it('answers 404 for a demo admin token without a clinic', () => {
    expect(() => adminScope({ sub: 'd', role: 'admin', demo: 'session' }, undefined)).toThrow(NotFoundError);
  });

  it('resolves the clinic of clinic-scoped reads from the scope', () => {
    expect(clinicFor(demoAdmin, undefined)).toBe(OWN);
    expect(() => clinicFor(demoAdmin, OTHER)).toThrow(NotFoundError);
    expect(clinicFor(realAdmin, OTHER)).toBe(OTHER);
    expect(() => clinicFor(realAdmin, undefined)).toThrow(ValidationError);
    expect(clinicFor(demoVet, OTHER)).toBe(OWN);
  });

  it('blocks platform mutations for any demo session with the demo message', () => {
    expect(() => forbidInDemo(demoAdmin)).toThrow(new ForbiddenError(DEMO_BLOCKED));
    expect(() => forbidInDemo(demoVet)).toThrow(ForbiddenError);
    expect(() => forbidInDemo(realAdmin)).not.toThrow();
  });
});
