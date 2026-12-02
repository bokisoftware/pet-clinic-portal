import { describe, expect, it, vi } from 'vitest';
import { ipGroup } from '../../common/http/ip-group.js';
import type { AuthResult } from '../auth/auth.types.js';
import { DemoVisitService } from './demo-visit.service.js';
import type { DemoSessionInfo } from './demo.service.js';

const SALT = 'salt';
const session = { accessToken: 'a', refreshToken: 'r' } as AuthResult;
const info = { clinicName: 'Northpaw', clinicSlug: 'northpaw' } as DemoSessionInfo;

function visits() {
  const demo = {
    start: vi.fn(async () => ({ sessionId: 's1', userId: 'vet' })),
    userFor: vi.fn(async (_session: string, role: string) => (role === 'owner' ? 'owner' : 'vet')),
    info: vi.fn(async () => info),
  };
  const budget = { left: vi.fn(async () => ({ calls: 4, exhausted: false })) };
  const sessions = { issueDemo: vi.fn(async () => session) };
  const service = new DemoVisitService({
    demo,
    budget,
    sessions,
    ipSalt: SALT,
  });
  return { service, demo, budget, sessions };
}

describe('DemoVisitService', () => {
  it('starts a sandbox for the network of the visitor and signs in as its vet', async () => {
    const { service, demo, sessions } = visits();
    expect(await service.start('203.0.113.9', 'token')).toBe(session);
    expect(demo.start).toHaveBeenCalledWith('203.0.113.9', ipGroup('203.0.113.9', SALT), 'token');
    expect(sessions.issueDemo).toHaveBeenCalledWith('vet', 's1');
  });

  it('switches to the owner, and to the vet acting as administrator', async () => {
    const { service, sessions } = visits();
    await service.switchRole('s1', 'owner');
    await service.switchRole('s1', 'admin');
    expect(sessions.issueDemo.mock.calls).toEqual([
      ['owner', 's1', false],
      ['vet', 's1', true],
    ]);
  });

  it('reports the sandbox with the AI requests left for the visitor', async () => {
    const { service, budget } = visits();
    expect(await service.session('s1', '203.0.113.9')).toEqual({
      ...info,
      aiCallsLeft: 4,
      aiExhausted: false,
    });
    expect(budget.left).toHaveBeenCalledWith('s1', ipGroup('203.0.113.9', SALT));
  });
});
