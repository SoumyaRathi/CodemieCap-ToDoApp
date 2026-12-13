const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Must match PASSWORD_RESET_FILE set in tests/e2e/server.js.
const TOKEN_FILE = path.join(os.tmpdir(), 'cap15-e2e-passwordResetTokens.json');
const GENERIC_MESSAGE = 'If an account exists, a reset link has been sent.';
const OLD_PASSWORD = 'oldPassword1';
const NEW_PASSWORD = 'newPassword1';

const readTokens = () => JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
const writeTokens = (t) => fs.writeFileSync(TOKEN_FILE, JSON.stringify(t, null, 2));

async function createUser(request) {
  const email = `cap15-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const res = await request.post('/signup', { data: { name: 'Reset User', email, password: OLD_PASSWORD } });
  expect(res.status()).toBe(201);
  return email;
}

// Requests a reset through the API and reads the token from the persistence file
// (the app only logs the reset URL to the server console; no email is sent).
async function issueToken(request, email) {
  writeTokens({});
  const res = await request.post('/password-reset/request', { data: { identifier: email } });
  expect(res.status()).toBe(200);
  const tokens = Object.keys(readTokens());
  expect(tokens).toHaveLength(1);
  return tokens[0];
}

async function openLogin(page) {
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await expect(page.locator('#auth-modal-title')).toHaveText('Login');
}

async function openResetLink(page, token) {
  await page.goto(`/?resetToken=${token}`);
  await expect(page.locator('#auth-modal-title')).toHaveText('Set new password');
}

async function fillReset(page, newPassword, confirmPassword) {
  await page.fill('#reset-new-password', newPassword);
  await page.fill('#reset-confirm-password', confirmPassword);
}

test.describe('CAP-15 UI: forgot password / reset password', () => {
  test.beforeEach(() => writeTokens({}));

  test('E2E-AC1) login modal shows a visible "Forgot password?" link that opens the request-reset view', async ({ page }) => {
    await openLogin(page);
    const link = page.locator('#forgot-password-link');
    await expect(link).toBeVisible();
    await expect(link).toHaveText('Forgot password?');
    await link.click();
    await expect(page.locator('#auth-modal-title')).toHaveText('Reset password');
    await expect(page.locator('#auth-forgot-section')).toBeVisible();
    await expect(page.locator('#forgot-identifier')).toBeVisible();
    await expect(page.locator('#forgot-submit-btn')).toBeVisible();
    await expect(page.locator('#auth-form')).toBeHidden();
    await expect(page.locator('#auth-reset-section')).toBeHidden();
  });

  test('E2E-AC1) request view has a way back to login, and the link is not shown in sign-up mode', async ({ page }) => {
    await openLogin(page);
    await page.click('#auth-toggle-link');
    await expect(page.locator('#auth-modal-title')).toHaveText('Sign Up');
    await expect(page.locator('#forgot-password-link')).toBeHidden();
    await page.click('#auth-toggle-link');
    await page.click('#forgot-password-link');
    await page.click('#forgot-back-to-login');
    await expect(page.locator('#auth-modal-title')).toHaveText('Login');
    await expect(page.locator('#auth-form')).toBeVisible();
  });

  test('E2E-AC2) empty email shows an inline error and sends no request', async ({ page }) => {
    let calls = 0;
    await page.route('**/password-reset/request', route => { calls++; route.continue(); });
    await openLogin(page);
    await page.click('#forgot-password-link');
    await page.click('#forgot-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('Email required.');
    await expect(page.locator('#forgot-identifier')).toHaveClass(/input-error/);
    expect(calls).toBe(0);
  });

  test('E2E-AC2) unknown and known emails show the same generic success message', async ({ page, request }) => {
    const known = await createUser(request);
    await openLogin(page);
    await page.click('#forgot-password-link');

    await page.fill('#forgot-identifier', `nobody-${known}`);
    await page.click('#forgot-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText(GENERIC_MESSAGE);
    await expect(page.locator('#auth-error')).toHaveClass(/success/);
    const unknownText = await page.locator('#auth-error').innerText();
    expect(Object.keys(readTokens())).toHaveLength(0);

    await page.fill('#forgot-identifier', known);
    await page.click('#forgot-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText(GENERIC_MESSAGE);
    await expect(page.locator('#auth-error')).toHaveClass(/success/);
    const knownText = await page.locator('#auth-error').innerText();

    expect(knownText).toBe(unknownText);
    expect(knownText).not.toContain(known);
    expect(Object.keys(readTokens())).toHaveLength(1);
  });

  test('E2E-AC4) ?resetToken= link opens the reset view with the token pre-filled', async ({ page, request }) => {
    const token = await issueToken(request, await createUser(request));
    await openResetLink(page, token);
    await expect(page.locator('#auth-reset-section')).toBeVisible();
    await expect(page.locator('#auth-form')).toBeHidden();
    await expect(page.locator('#reset-token')).toHaveValue(token);
    await expect(page.locator('#reset-token')).toHaveJSProperty('readOnly', true);
    await expect(page.locator('#reset-new-password')).toBeVisible();
    await expect(page.locator('#reset-confirm-password')).toBeVisible();
  });

  test('E2E-AC5) mismatched passwords show a clear field error and block submission', async ({ page, request }) => {
    const token = await issueToken(request, await createUser(request));
    let calls = 0;
    await page.route('**/password-reset/confirm', route => { calls++; route.continue(); });
    await openResetLink(page, token);
    await fillReset(page, NEW_PASSWORD, 'differentPass1');
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('Passwords do not match.');
    await expect(page.locator('#reset-confirm-password')).toHaveClass(/input-error/);
    await expect(page.locator('#auth-error')).not.toHaveClass(/success/);
    expect(calls).toBe(0);
    expect(readTokens()[token].usedAt).toBeNull();
  });

  test('E2E-AC5) password policy: too-short password is rejected with a field error before any request', async ({ page, request }) => {
    const token = await issueToken(request, await createUser(request));
    let calls = 0;
    await page.route('**/password-reset/confirm', route => { calls++; route.continue(); });
    await openResetLink(page, token);
    await fillReset(page, 'short1', 'short1');
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('Password must be at least 8 characters.');
    await expect(page.locator('#reset-new-password')).toHaveClass(/input-error/);
    expect(calls).toBe(0);
  });

  test('E2E-AC5) empty new/confirm password fields show required-field errors', async ({ page, request }) => {
    const token = await issueToken(request, await createUser(request));
    await openResetLink(page, token);
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('New password required.');
    await expect(page.locator('#reset-new-password')).toHaveClass(/input-error/);
    await page.fill('#reset-new-password', NEW_PASSWORD);
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('Confirm password required.');
    await expect(page.locator('#reset-confirm-password')).toHaveClass(/input-error/);
  });

  test('E2E-AC4/AC7) valid reset returns to sign-in with a success message; new password works, old one does not', async ({ page, request }) => {
    const email = await createUser(request);
    const token = await issueToken(request, email);
    await openResetLink(page, token);
    await fillReset(page, NEW_PASSWORD, NEW_PASSWORD);
    await page.click('#reset-submit-btn');

    await expect(page.locator('#auth-modal-title')).toHaveText('Login');
    await expect(page.locator('#auth-form')).toBeVisible();
    await expect(page.locator('#auth-reset-section')).toBeHidden();
    await expect(page.locator('#auth-error')).toHaveText('Password updated. Please login.');
    await expect(page.locator('#auth-error')).toHaveClass(/success/);
    expect(page.url()).not.toContain('resetToken');
    expect(readTokens()[token].usedAt).toBeTruthy();

    await page.fill('#auth-email', email);
    await page.fill('#auth-password', OLD_PASSWORD);
    await page.click('#auth-submit-btn');
    await expect(page.locator('#auth-error')).toContainText(/invalid/i);
    await expect(page.locator('#auth-error')).not.toHaveClass(/success/);
    await expect(page.locator('#auth-modal')).toBeVisible();

    await page.fill('#auth-email', email);
    await page.fill('#auth-password', NEW_PASSWORD);
    await page.click('#auth-submit-btn');
    await expect(page.locator('#auth-modal')).toBeHidden();
    await expect(page.locator('#user-info')).toContainText(email);
  });

  test('E2E-AC6) invalid token shows a non-ambiguous error and a link to request a new reset email', async ({ page, request }) => {
    const email = await createUser(request);
    await openResetLink(page, 'f'.repeat(64));
    await fillReset(page, NEW_PASSWORD, NEW_PASSWORD);
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toContainText('Invalid or expired token.');
    await expect(page.locator('#auth-error')).toContainText('request a new reset link');
    await expect(page.locator('#auth-error')).not.toHaveClass(/success/);

    const newLink = page.locator('#reset-back-to-forgot');
    await expect(newLink).toBeVisible();
    await expect(newLink).toHaveText('Request a new reset link');
    await newLink.click();
    await expect(page.locator('#auth-modal-title')).toHaveText('Reset password');
    expect(page.url()).not.toContain('resetToken');

    await page.fill('#forgot-identifier', email);
    await page.click('#forgot-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText(GENERIC_MESSAGE);
  });

  test('E2E-AC6) already-used token is rejected with "Token already used." and a new-link option', async ({ page, request }) => {
    const email = await createUser(request);
    const token = await issueToken(request, email);
    await openResetLink(page, token);
    await fillReset(page, NEW_PASSWORD, NEW_PASSWORD);
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toHaveText('Password updated. Please login.');

    await openResetLink(page, token);
    await fillReset(page, 'anotherPass99', 'anotherPass99');
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toContainText('Token already used.');
    await expect(page.locator('#auth-error')).toContainText('request a new reset link');
    await expect(page.locator('#reset-back-to-forgot')).toBeVisible();
  });

  test('E2E-AC6) expired token is rejected with "Token expired." and a new-link option', async ({ page, request }) => {
    const token = await issueToken(request, await createUser(request));
    const tokens = readTokens();
    tokens[token].expiresAt = new Date(Date.now() - 1000).toISOString();
    writeTokens(tokens);
    await openResetLink(page, token);
    await fillReset(page, NEW_PASSWORD, NEW_PASSWORD);
    await page.click('#reset-submit-btn');
    await expect(page.locator('#auth-error')).toContainText('Token expired.');
    await expect(page.locator('#auth-error')).toContainText('request a new reset link');
    await expect(page.locator('#reset-back-to-forgot')).toBeVisible();
    expect(readTokens()[token].usedAt).toBeNull();
  });

  test('Plan) Enter submits the reset form, and outside click closes the auth modal but inside click does not', async ({ page, request }) => {
    const token = await issueToken(request, await createUser(request));
    await openResetLink(page, token);
    await fillReset(page, NEW_PASSWORD, NEW_PASSWORD);
    await page.press('#reset-confirm-password', 'Enter');
    await expect(page.locator('#auth-error')).toHaveText('Password updated. Please login.');

    await page.click('#auth-modal-title');
    await expect(page.locator('#auth-modal')).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(page.locator('#auth-modal')).toBeHidden();
  });
});
