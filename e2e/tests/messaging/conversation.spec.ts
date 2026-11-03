import { expect, test } from '@playwright/test';
import { contextFor } from '../../fixtures/auth.js';
import { clinic } from '../../fixtures/seed.js';

test.describe('messaging', () => {
  test('an owner writes to the clinic, a vet replies from the inbox, and the owner reads the reply', async ({
    browser,
  }) => {
    const stamp = Date.now().toString(36);
    const subject = `Question ${stamp}`;
    const ownerContext = await contextFor(browser, 'miaWalker');
    const owner = await ownerContext.newPage();
    await owner.goto(`/portal/${clinic('northPaws').slug}/messages`);
    await owner.getByTestId('new-message-button').click();
    const sheet = owner.getByTestId('new-conversation-sheet');
    await sheet.getByTestId('message-subject-input').fill(subject);
    await sheet.getByTestId('message-body-input').fill('Can Max have a bath two days after the drops?');
    await sheet.getByTestId('send-new-message-button').click();
    await expect(owner.getByTestId('conversation-subject')).toHaveText(subject);

    const vetContext = await contextFor(browser, 'annJames');
    const vet = await vetContext.newPage();
    await vet.goto('/clinic/inbox?unread=1');
    await vet.getByTestId('conversation-item').filter({ hasText: subject }).click();
    await expect(vet.getByTestId('chat-message')).toHaveCount(1);
    await vet.getByTestId('reply-input').fill('Yes, two days after is fine.');
    await vet.getByTestId('send-reply-button').click();
    await expect(vet.getByTestId('chat-message')).toHaveCount(2);
    await vet.getByTestId('toggle-status-button').click();
    await expect(vet.getByTestId('conversation-closed')).toBeVisible();

    await owner.reload();
    await expect(owner.getByTestId('chat-message').last()).toContainText('Yes, two days after is fine.');
    await expect(owner.getByTestId('conversation-closed')).toBeVisible();
    await owner.getByTestId('reply-input').fill('Thanks!');
    await owner.getByTestId('send-reply-button').click();
    await expect(owner.getByTestId('conversation-closed')).toHaveCount(0);
    await ownerContext.close();
    await vetContext.close();
  });
});
