import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, pet } from '../../fixtures/seed.js';

test.describe('owner assistant', () => {
  test('answers about my pet with a citation, and offers to book when asked', async ({ page }) => {
    await loginViaUi(page, 'miaWalker');
    await page.getByTestId('nav-assistant').click();
    await expect(page.getByTestId('assistant-page')).toBeVisible();
    await expect(page.getByTestId('assistant-pet-select')).toHaveCount(1);
    await expect(page.getByTestId('assistant-welcome')).toContainText('Ask anything');
    await page.getByTestId('assistant-pet-option').filter({ hasText: pet('max').name }).click();
    await expect(page.getByTestId('assistant-suggestion')).toHaveCount(3);

    await page.getByTestId('assistant-question-input').fill("How do I look after Max's ears after swimming?");
    await page.getByTestId('assistant-send-button').click();
    const answer = page.getByTestId('assistant-answer').first();
    await expect(answer).toHaveText(
      "This demo has used all its AI requests, so the assistant can't answer. Message the clinic instead.",
    );
    await expect(page.getByTestId('citation-item').first()).toHaveText("Caring for your dog's ears");
    await expect(page.getByTestId('book-suggested-button')).toHaveCount(0);

    await page.getByTestId('assistant-question-input').fill('Should I book a check-up for the ears?');
    await page.getByTestId('assistant-send-button').click();
    await expect(page.getByTestId('assistant-answer')).toHaveCount(2);
    await page.getByTestId('book-suggested-button').click();
    await expect(page).toHaveURL(/\/portal\/[^/]+\/appointments\/new\?petId=.*&duration=30/);
    await expect(page.getByTestId('staff-picker')).toBeVisible();
    await page.getByTestId('booking-step-pet').click();
    await expect(page.locator('[data-testid="pet-option"][aria-checked="true"]')).toHaveAttribute(
      'data-pet-id',
      pet('max').id,
    );
    await page.getByTestId('booking-next-button').click();
    await page.getByTestId('staff-item').first().click();
    await page.getByTestId('booking-next-button').click();
    await expect(page.getByTestId('duration-select')).toHaveValue('30');
  });

  test('a south-tails owner asking about a rabbit gets the rabbit article, not the dog one', async ({
    page,
  }) => {
    await loginViaUi(page, 'samRiversSouth');
    await page.goto(`/portal/${clinic('southTails').slug}/assistant`);
    await page.getByTestId('assistant-question-input').fill("Are Biscuit's teeth wearing down properly?");
    await page.getByTestId('assistant-send-button').click();
    await expect(page.getByTestId('assistant-answer').first()).toBeVisible();
    await expect(page.getByTestId('citation-item').first()).toHaveText('Rabbit dental health basics');
  });
});
