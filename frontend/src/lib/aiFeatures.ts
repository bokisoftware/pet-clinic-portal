import type { AiFeature } from '../api/generated';

export type AiFeatureInfo = { label: string; about: string };

export const AI_FEATURE_INFO: Record<AiFeature, AiFeatureInfo> = {
  visit_notes: {
    label: 'Visit notes',
    about: 'Turns quick or dictated notes into a clean clinical note for you to check and save.',
  },
  records_import: {
    label: 'Records import',
    about: 'Reads a referral letter or PDF and proposes records. Nothing is saved until you confirm.',
  },
  patient_summary: {
    label: 'Patient summary',
    about: "A short summary of the patient's history, on the patient page and before a visit.",
  },
  reply_drafts: {
    label: 'Reply drafts',
    about: "Drafts and suggests replies to pet owners from the thread and the pet's records. You send them.",
  },
  message_triage: {
    label: 'Message triage',
    about: 'Reads each new message from a pet owner and marks how urgent it looks.',
  },
  booking_triage: {
    label: 'Booking triage',
    about: 'Reads the reason of each new booking and marks it routine or urgent.',
  },
  home_care: {
    label: 'Home-care instructions',
    about: 'Drafts instructions for the owner from the records of a completed visit.',
  },
  campaign_drafts: {
    label: 'Campaign drafts',
    about: 'Drafts a campaign message from a one-line goal.',
  },
  no_show_risk: {
    label: 'Likely no-shows',
    about: 'Estimates from past appointments how likely an owner is not to come.',
  },
  weight_alerts: {
    label: 'Weight alerts',
    about: "Flags a weight that is off the pet's usual trend, on the chart and as a notification.",
  },
  assistant: {
    label: 'Assistant',
    about: "Answers your questions from your pet's records and the clinic's articles, with sources.",
  },
  record_explanations: {
    label: 'Record explanations',
    about: 'Puts a lab result, X-ray report or visit note into plain words.',
  },
  visit_prep: {
    label: 'Visit preparation',
    about: 'A short list of what to bring and note down before a visit.',
  },
  quick_replies: {
    label: 'Suggested replies',
    about: 'Suggests up to three short replies in a conversation with the clinic.',
  },
  briefing: {
    label: 'Weekly briefing',
    about: "Sums up a clinic's week from its bookings and revenue.",
  },
  analytics_insights: {
    label: 'What changed',
    about: 'Reads the dashboard figures and points out what changed.',
  },
  data_questions: {
    label: 'Questions about data',
    about: 'Answers a question in plain words with read-only queries over clinic data.',
  },
  article_drafts: {
    label: 'Article drafts',
    about: 'Drafts a knowledge article from its title for you to edit.',
  },
};
