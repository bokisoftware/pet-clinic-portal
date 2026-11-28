import { describe, expect, it } from 'vitest';
import { demoInboxUrl } from './demoInbox';

describe('demoInboxUrl', () => {
  it('opens the mail catcher filtered to the visitor’s own demo clinic', () => {
    expect(demoInboxUrl('demo-07')).toBe('/mailpit/search?q=clinic07.test.com');
    expect(demoInboxUrl('north-paws')).toBeNull();
    expect(demoInboxUrl(null)).toBeNull();
  });
});
