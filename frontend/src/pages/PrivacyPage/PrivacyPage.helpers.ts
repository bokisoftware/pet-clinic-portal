import type { Section, SiteSetup } from './PrivacyPage.types';

const HUMAN_CHECK =
  'Verification. Before a demo session starts, Cloudflare Turnstile verifies that the request comes from a person. Cloudflare processes your IP address and browser information for this purpose.';

const PAGE_COUNTS =
  'We record aggregate page views to understand how the site is used. These statistics use no cookies and do not identify individual visitors.';

const ERROR_REPORTS =
  'If an error occurs, a technical report is recorded to help us resolve it. Reports do not include your name, the content you entered or your IP address.';

export function builtWith(
  env: Record<string, string | undefined>,
): Pick<SiteSetup, 'pageCounts' | 'errorReports'> {
  return {
    pageCounts: Boolean(env['VITE_UMAMI_WEBSITE_ID']),
    errorReports: Boolean(env['VITE_SENTRY_DSN']),
  };
}

export function sections({ humanCheck, pageCounts, errorReports }: SiteSetup): Section[] {
  return [
    {
      title: 'About Pet Portal',
      body: [
        'Pet Portal is a demonstration product. It is not a commercial service and nothing is sold through it. All clinics, staff, pet owners and pets shown are fictional.',
      ],
    },
    {
      title: 'Information we collect',
      body: [
        'Usage limits. To keep the demo available to everyone, we limit how many demo sessions and AI responses can be used from one internet connection. For this purpose we store your IP address in anonymised form. The anonymised value cannot be converted back into your IP address and is deleted every night.',
        'Clinic sign-up. If you create a clinic, we keep your IP address for up to 24 hours to prevent automated sign-ups.',
        'Account details. The name, email address and other details you provide when you sign up are stored so that you can log in and use the service.',
        ...(humanCheck ? [HUMAN_CHECK] : []),
      ],
    },
    {
      title: 'Cookies and analytics',
      body: [
        'We use a single cookie, which keeps you logged in. We do not use advertising or tracking cookies.',
        ...(pageCounts ? [PAGE_COUNTS] : []),
        ...(errorReports ? [ERROR_REPORTS] : []),
      ],
    },
    {
      title: 'AI features',
      body: [
        'When you use an AI feature, the content involved (for example a question to the assistant, visit notes or a message) is sent to an AI model to generate the response.',
        'Depending on how the site is configured, the model runs on our own server or is provided by a third party. We only use third-party providers that do not retain your content and do not use it to train their models.',
        'AI features can be turned off at any time: for a clinic by its manager under Settings, and by pet owners under Account.',
      ],
    },
    {
      title: 'Data retention',
      body: [
        'Content you enter in a demo clinic is deleted about ten minutes after your session ends, before the clinic is made available to another visitor. All demo data is deleted every night.',
        'Server logs are kept for troubleshooting. They contain the anonymised value described above, not your IP address or the content you entered.',
      ],
    },
    {
      title: 'Use of the demo',
      body: ['Please do not enter real personal or medical information in the demo.'],
    },
  ];
}
