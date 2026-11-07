import type { ScriptBook } from './common/ai/scripted.js';
import { ADMIN_SCRIPTS } from './features/admin/agents/scripted.js';
import { ANALYTICS_SCRIPTS } from './features/analytics/agents/scripted.js';
import { APPOINTMENT_SCRIPTS } from './features/appointments/agents/scripted.js';
import { ASSISTANT_SCRIPTS } from './features/assistant/agents/scripted.js';
import { BRIEFING_SCRIPTS } from './features/briefing/agents/scripted.js';
import { CAMPAIGN_SCRIPTS } from './features/campaigns/agents/scripted.js';
import { MESSAGING_SCRIPTS } from './features/messaging/agents/scripted.js';
import { RECORD_SCRIPTS } from './features/records/agents/scripted.js';

export const SCRIPTED_ANSWERS: ScriptBook = {
  ...ADMIN_SCRIPTS,
  ...ANALYTICS_SCRIPTS,
  ...APPOINTMENT_SCRIPTS,
  ...ASSISTANT_SCRIPTS,
  ...BRIEFING_SCRIPTS,
  ...CAMPAIGN_SCRIPTS,
  ...MESSAGING_SCRIPTS,
  ...RECORD_SCRIPTS,
};
