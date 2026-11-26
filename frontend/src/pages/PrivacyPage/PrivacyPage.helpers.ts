import type { Section } from './PrivacyPage.types';

export function sections(humanCheck: boolean): Section[] {
  return [
    {
      title: 'Who runs this',
      body: [
        'Pet Portal is a non-commercial portfolio project. Nothing here is sold, and the clinics, vets, pet owners and pets are fictional.',
      ],
    },
    {
      title: 'What is processed',
      body: [
        'The demo stores a salted hash of your network, not your IP address, to limit how many sandboxes and AI requests one network can use. Signing up a clinic keeps your IP address for about an hour to limit sign-ups from one address.',
        ...(humanCheck
          ? [
              'Starting the demo runs Cloudflare Turnstile, a human check that sees your IP address and browser.',
            ]
          : []),
        'One cookie keeps you signed in to your sandbox. It is needed for the demo to work. There are no analytics and no tracking cookies.',
        'What you type into the assistant, visit notes, records import and message replies is sent to a model to produce an answer. It is not used to train models: with a hosted model, only providers that neither train on prompts nor keep them are used.',
        'Every AI feature has a switch. A clinic manager turns features off for the clinic under Settings, a pet owner under Account.',
        'Anything you enter in your sandbox clinic stays in that sandbox.',
      ],
    },
    {
      title: 'How long',
      body: [
        'What you enter in your sandbox is wiped about ten minutes after you stop using it, before anyone else gets that clinic. Every sandbox and the per-network counters are also deleted at the nightly reset at 03:00 UTC. Request logs record the hash of your network and no request bodies.',
      ],
    },
    {
      title: 'Your data',
      body: [
        "Please don't enter real personal or medical information. Anything entered in a sandbox is wiped after you leave it and at the next nightly reset.",
      ],
    },
  ];
}
