import type { Section, SiteSetup } from './PrivacyPage.types';

const HUMAN_CHECK =
  'Before the demo starts, Cloudflare checks that you are a person and not a program. To do that, Cloudflare sees your IP address and some details of your browser.';

const PAGE_COUNTS =
  'The site counts how often each page is opened. The count holds no name and no cookie, and nothing in it follows you from page to page.';

const ERROR_REPORTS =
  'When something on the site breaks, a report of the fault is saved so it can be fixed. It holds no names, nothing you typed and no IP address.';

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
      title: 'Who runs this',
      body: [
        'Pet Portal is a non-commercial demo. Nothing is sold here, and every clinic, vet, pet owner and pet in it is made up.',
      ],
    },
    {
      title: 'What the site keeps about you',
      body: [
        'So that one visitor cannot use up the demo for everyone, the site remembers how many demo clinics and AI answers have been used from your internet connection. It does this with a scrambled code made from your IP address. The code cannot be turned back into the address, and it is deleted every night.',
        'If you create a clinic of your own, your IP address is kept for about a day, to limit how many clinics one address can create.',
        ...(humanCheck ? [HUMAN_CHECK] : []),
        'One cookie keeps you logged in. The site sets no advertising or tracking cookies.',
        ...(pageCounts ? [PAGE_COUNTS] : []),
        ...(errorReports ? [ERROR_REPORTS] : []),
      ],
    },
    {
      title: 'What the AI sees',
      body: [
        'When you use an AI feature (the assistant, visit notes, importing records, a suggested reply), the text involved is sent to an AI model so that it can write the answer.',
        'The model runs either on the same server as this site or at another company. When another company runs it, only companies that promise not to keep your text and not to train their AI on it are used.',
        'Every AI feature can be switched off: a clinic manager does it for the clinic under Settings, a pet owner under Account.',
      ],
    },
    {
      title: 'How long it is kept',
      body: [
        'What you do in a demo clinic is erased about ten minutes after you stop using it, before anyone else gets that clinic. Everything in the demo is erased again every night.',
        'The server keeps a technical log of requests so that faults can be found. It holds the scrambled code for your connection, never your IP address and never what you typed.',
      ],
    },
    {
      title: 'Please use made-up details',
      body: [
        'Do not type real names, addresses or medical details into the demo. Other visitors never see your clinic, but this is a demo and should be treated as one.',
      ],
    },
  ];
}
