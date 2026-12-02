import type { Static } from '@sinclair/typebox';
import { ipGroup } from '../../common/http/ip-group.js';
import type { AuthResult } from '../auth/auth.types.js';
import type { SessionsService } from '../auth/sessions.service.js';
import type { AiBudgetService } from './ai-budget.service.js';
import type { DemoSessionResponse } from './demo.schema.js';
import type { DemoRole, DemoService } from './demo.service.js';

export type DemoVisitDeps = {
  demo: Pick<DemoService, 'start' | 'userFor' | 'info'>;
  budget: Pick<AiBudgetService, 'left'>;
  sessions: Pick<SessionsService, 'issueDemo'>;
  ipSalt: string;
};

export type DemoSessionView = Static<typeof DemoSessionResponse>;

export class DemoVisitService {
  constructor(private readonly deps: DemoVisitDeps) {}

  async start(ip: string, humanToken: string | undefined): Promise<AuthResult> {
    const started = await this.deps.demo.start(ip, ipGroup(ip, this.deps.ipSalt), humanToken);
    return this.deps.sessions.issueDemo(started.userId, started.sessionId);
  }

  async switchRole(sessionId: string, role: DemoRole): Promise<AuthResult> {
    const userId = await this.deps.demo.userFor(sessionId, role);
    return this.deps.sessions.issueDemo(userId, sessionId, role === 'admin');
  }

  async session(sessionId: string, ip: string): Promise<DemoSessionView> {
    const info = await this.deps.demo.info(sessionId);
    const left = await this.deps.budget.left(sessionId, ipGroup(ip, this.deps.ipSalt));
    return { ...info, aiCallsLeft: left.calls, aiExhausted: left.exhausted };
  }
}
