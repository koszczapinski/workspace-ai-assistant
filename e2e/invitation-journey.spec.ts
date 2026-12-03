import { expect, test } from '@playwright/test';

test('an Owner invites a new person who accepts, lands in the Workspace and appears in the member list', async ({ page, browser }) => {
  const ownerEmail = process.env.DEMO_USER_A_EMAIL ?? 'user-a@example.test';
  const ownerPassword = process.env.DEMO_USER_A_PASSWORD ?? 'test-user-a-password';
  const unique = Date.now();
  const newName = `Invited ${unique}`;
  const newEmail = `invited-${unique}@example.test`;

  // The Owner signs in and creates an Invitation.
  await page.goto('/login');
  await page.getByLabel('Email').fill(ownerEmail);
  await page.getByLabel('Password').fill(ownerPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/w/workspace-a/members');
  await page.getByRole('button', { name: 'Create invitation link' }).click();
  const link = await page.getByLabel('Invitation link').inputValue();
  expect(link).toContain('/invite/');

  // A new person, in a separate browser context without a Session, accepts it.
  const guest = await browser.newContext();
  try {
    const guestPage = await guest.newPage();
    await guestPage.goto(link);
    await expect(guestPage.getByRole('heading', { name: 'Join Northstar Studio' })).toBeVisible();
    await guestPage.getByLabel('Name').fill(newName);
    await guestPage.getByLabel('Email').fill(newEmail);
    await guestPage.getByLabel('Password').fill('a-fresh-password-1');
    await guestPage.getByRole('button', { name: 'Create account and join' }).click();
    await expect(guestPage).toHaveURL(/\/w\/workspace-a$/);
    await expect(guestPage.getByRole('heading', { name: 'Northstar Studio' })).toBeVisible();

    // The link is single-use.
    await guestPage.goto(link);
    await expect(guestPage.getByRole('heading', { name: 'This link is not valid' })).toBeVisible();
  } finally {
    await guest.close();
  }

  // The Owner sees the new Member, then removes them so the journey can run again.
  await page.reload();
  const row = page.getByRole('listitem').filter({ hasText: newEmail });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Member');
  await row.getByRole('button', { name: `Remove ${newName}` }).click();
  await expect(row).toHaveCount(0);
});

test('a signed-out User with an account signs in from the Invitation link, returns to it and joins', async ({ page, browser }) => {
  const ownerEmail = process.env.DEMO_USER_A_EMAIL ?? 'user-a@example.test';
  const ownerPassword = process.env.DEMO_USER_A_PASSWORD ?? 'test-user-a-password';
  const joinerEmail = process.env.DEMO_USER_B_EMAIL ?? 'user-b@example.test';
  const joinerPassword = process.env.DEMO_USER_B_PASSWORD ?? 'test-user-b-password';

  // The Owner of Northstar Studio creates a Member Invitation.
  await page.goto('/login');
  await page.getByLabel('Email').fill(ownerEmail);
  await page.getByLabel('Password').fill(ownerPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/w/workspace-a/members');
  await page.getByRole('button', { name: 'Create invitation link' }).click();
  const link = await page.getByLabel('Invitation link').inputValue();
  const invitationPath = new URL(link).pathname;

  // The Owner of Harbor Analytics opens it without a Session.
  const joiner = await browser.newContext();
  try {
    const joinerPage = await joiner.newPage();
    await joinerPage.goto(link);
    await joinerPage.getByRole('link', { name: 'Sign in to join' }).click();
    await expect(joinerPage).toHaveURL(/\/login\?next=/);
    await joinerPage.getByLabel('Email').fill(joinerEmail);
    await joinerPage.getByLabel('Password').fill(joinerPassword);
    await joinerPage.getByRole('button', { name: 'Sign in' }).click();

    await expect(joinerPage).toHaveURL(url => url.pathname === invitationPath);
    await joinerPage.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(joinerPage).toHaveURL(/\/w\/workspace-a$/);
    await expect(joinerPage.getByRole('heading', { name: 'Northstar Studio' })).toBeVisible();

    await joinerPage.goto('/');
    await expect(joinerPage.getByRole('link', { name: /Northstar Studio/ })).toBeVisible();
    await expect(joinerPage.getByRole('link', { name: /Harbor Analytics/ })).toBeVisible();

    // The link is single-use.
    await joinerPage.goto(link);
    await expect(joinerPage.getByRole('heading', { name: 'This link is not valid' })).toBeVisible();
  } finally {
    await joiner.close();
    // Remove the Membership, also after a failure, so the journey can run again.
    await page.reload();
    await expect(page.getByRole('listitem').filter({ hasText: ownerEmail })).toBeVisible();
    const row = page.getByRole('listitem').filter({ hasText: joinerEmail });
    if (await row.count()) {
      await row.getByRole('button', { name: /^Remove / }).click();
      await expect(row).toHaveCount(0);
    }
  }
});
