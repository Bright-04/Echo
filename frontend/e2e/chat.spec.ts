import { test, expect } from '@playwright/test';

test('sign in with credentials, open channel, send message', async ({ page }) => {
  // Navigate to sign in page
  await page.goto('/signin');

  // Fill credentials form (dev defaults are prefilled on the page)
  await page.fill('input[placeholder="you@example.com"]', 'you@example.com');
  await page.fill('input[placeholder="password"]', 'password');
  await page.click('button:has-text("Sign in")');

  // Wait for session to be established - redirect or UI change
  await page.waitForTimeout(800);

  // Go to channels list
  await page.goto('/channels');

  // Click the first channel link (assumes seeded channel named general)
  const channelLink = page.locator('a', { hasText: '#general' }).first();
  await expect(channelLink).toBeVisible();
  await channelLink.click();

  // Wait for channel page to load and messages to appear
  await expect(page.locator('text=Welcome to Echo! This is a seeded demo message.')).toBeVisible({
    timeout: 5000,
  });

  // Send a unique message
  const unique = `E2E test message ${Date.now()}`;
  await page.fill('input[placeholder="Write a message..."]', unique);
  await page.click('button:has-text("Send")');

  // Assert the sent message appears
  await expect(page.locator(`text=${unique}`)).toBeVisible({ timeout: 5000 });
});
