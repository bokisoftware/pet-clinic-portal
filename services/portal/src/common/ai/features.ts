import type { Role } from '../auth/auth.js';

export const AI_FEATURES = [
  'visit_notes',
  'records_import',
  'patient_summary',
  'reply_drafts',
  'message_triage',
  'booking_triage',
  'home_care',
  'campaign_drafts',
  'no_show_risk',
  'weight_alerts',
  'assistant',
  'record_explanations',
  'visit_prep',
  'quick_replies',
  'briefing',
  'analytics_insights',
  'data_questions',
  'article_drafts',
] as const;

export type AiFeature = (typeof AI_FEATURES)[number];

export const AI_FEATURES_BY_ROLE: Record<Role, readonly AiFeature[]> = {
  vet: [
    'visit_notes',
    'records_import',
    'patient_summary',
    'reply_drafts',
    'message_triage',
    'booking_triage',
    'home_care',
    'campaign_drafts',
    'no_show_risk',
    'weight_alerts',
  ],
  owner: ['assistant', 'record_explanations', 'visit_prep', 'quick_replies'],
  admin: ['briefing', 'analytics_insights', 'data_questions', 'article_drafts', 'campaign_drafts'],
};

export type AiRouteFeature = AiFeature | Partial<Record<Role, AiFeature>>;

export const AI_FEATURE_OFF = 'This AI feature is turned off in the settings.';

declare module 'fastify' {
  interface FastifyContextConfig {
    ai?: AiRouteFeature;
  }
}
