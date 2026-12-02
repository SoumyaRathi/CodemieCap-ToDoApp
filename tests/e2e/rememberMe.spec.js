const { test, expect } = require('@playwright/test');

const PASSWORD = 'pw12345';
const THIRTY_DAYS_S = 30 * 24 * 60 * 60;

const uniqueEmail = () => `qa-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;

async function signUp(request, email) {
  const res = await request.post('/signup', { data: { name: 'QA User', email, password: PASSWORD } });
  expect(res.status()).toBe(201);
}

async function uiLogin(page, email, { remember, password = PASSWORD }) {
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', password);
  if (remember) await page.check('#auth-remember');
  await page.click('#auth-submit-btn');
}

async function expectLoggedIn(page, email) {
  await expect(page.locator('#auth-modal')).toBeHidden();
  await expect(page.locator('#logout-btn')).toBeVisible();
  await expect(page.locator('#user-info')).toContainText(email);
  await expect(page.locator('#add-todo-btn')).toBeVisible();
  await expect(page.locator('.output').first()).toBeVisible();
}

async function expectLoggedOut(page) {
  await expect(page.locator('#auth-modal')).toBeVisible();
  await expect(page.locator('#logout-btn')).toBeHidden();
  await expect(page.locator('#user-info')).toHaveText('');
}

const storageKeys = (page, kind) =>
  page.evaluate((k) => ['token', 'name', 'email'].filter((key) => window[k].getItem(key) !== null), kind);

const authCookie = async (context) => (await context.cookies()).find((c) => c.name === 'auth_session');

test.describe('CAP-7 UI: remember me', () => {
  test('AC1/AC5) toggle is visible and unchecked on login, hidden in signup mode, reset on reopen', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('#auth-remember')).toBeVisible();
    await expect(page.locator('#auth-remember')).not.toBeChecked();
    await expect(page.locator('#auth-remember-field')).toContainText('Remember me');

    await page.check('#auth-remember');
    await page.click('#auth-toggle-link');
    await expect(page.locator('#auth-remember-field')).toBeHidden();

    await page.click('#auth-toggle-link');
    await expect(page.locator('#auth-remember-field')).toBeVisible();
    await expect(page.locator('#auth-remember')).not.toBeChecked();
  });

  test('AC1/AC4) remember OFF: sessionStorage only, session cookie, new browser context is logged out', async ({
    browser,
    request,
  }) => {
    const email = uniqueEmail();
    await signUp(request, email);

    const context = await browser.newContext();
    const page = await context.newPage();
    await uiLogin(page, email, { remember: false });
    await expectLoggedIn(page, email);

    expect(await storageKeys(page, 'sessionStorage')).toEqual(['token', 'name', 'email']);
    expect(await storageKeys(page, 'localStorage')).toEqual([]);
    const cookie = await authCookie(context);
    expect(cookie).toBeDefined();
    expect(cookie.expires).toBe(-1);

    const state = await context.storageState();
    expect(state.origins.flatMap((o) => o.localStorage).filter((i) => i.name === 'token')).toHaveLength(0);
    await context.close();

    const restarted = await browser.newContext();
    const page2 = await restarted.newPage();
    await page2.goto('/');
    await expectLoggedOut(page2);
    await restarted.close();
  });

  test('AC2/AC3) remember ON: localStorage only, persistent cookie, restored context stays logged in', async ({
    browser,
    request,
  }) => {
    const email = uniqueEmail();
    await signUp(request, email);

    const context = await browser.newContext();
    const page = await context.newPage();
    await uiLogin(page, email, { remember: true });
    await expectLoggedIn(page, email);

    expect(await storageKeys(page, 'localStorage')).toEqual(['token', 'name', 'email']);
    expect(await storageKeys(page, 'sessionStorage')).toEqual([]);
    const cookie = await authCookie(context);
    expect(cookie).toBeDefined();
    const nowS = Date.now() / 1000;
    expect(cookie.expires).toBeGreaterThan(nowS + THIRTY_DAYS_S - 120);
    expect(cookie.expires).toBeLessThan(nowS + THIRTY_DAYS_S + 120);

    const state = await context.storageState();
    await context.close();

    const restarted = await browser.newContext({ storageState: state });
    const page2 = await restarted.newPage();
    await page2.goto('/');
    await expectLoggedIn(page2, email);
    await restarted.close();
  });

  test('AC2/AC3) remember ON survives a real persistent browser profile restart', async ({ playwright, request }, testInfo) => {
    const email = uniqueEmail();
    await signUp(request, email);
    const userDataDir = testInfo.outputPath('profile');
    const baseURL = testInfo.project.use.baseURL;

    const first = await playwright.chromium.launchPersistentContext(userDataDir, { baseURL });
    const page = await first.newPage();
    await uiLogin(page, email, { remember: true });
    await expectLoggedIn(page, email);
    await first.close();

    const second = await playwright.chromium.launchPersistentContext(userDataDir, { baseURL });
    const page2 = await second.newPage();
    await page2.goto('/');
    await expectLoggedIn(page2, email);
    await second.close();
  });

  test('AC6) invalid credentials with remember ON: error shown, nothing stored, no cookie', async ({ page, context, request }) => {
    const email = uniqueEmail();
    await signUp(request, email);

    await uiLogin(page, email, { remember: true, password: 'wrong-password' });
    await expect(page.locator('#auth-error')).toBeVisible();
    await expect(page.locator('#auth-error')).toContainText(/invalid/i);
    await expectLoggedOut(page);
    expect(await storageKeys(page, 'localStorage')).toEqual([]);
    expect(await storageKeys(page, 'sessionStorage')).toEqual([]);
    expect(await authCookie(context)).toBeUndefined();
  });

  for (const [ac, label, remember] of [
    ['AC7', 'remember ON', true],
    ['AC8', 'remember OFF', false],
  ]) {
    test(`${ac}) logout with ${label} clears storage and cookie, and a new context stays logged out`, async ({
      browser,
      request,
    }) => {
      const email = uniqueEmail();
      await signUp(request, email);

      const context = await browser.newContext();
      const page = await context.newPage();
      await uiLogin(page, email, { remember });
      await expectLoggedIn(page, email);

      const token = await page.evaluate(() => sessionStorage.getItem('token') || localStorage.getItem('token'));
      expect(token).toBeTruthy();

      await page.click('#logout-btn');
      await expectLoggedOut(page);
      expect(await storageKeys(page, 'localStorage')).toEqual([]);
      expect(await storageKeys(page, 'sessionStorage')).toEqual([]);
      expect(await authCookie(context)).toBeUndefined();

      const stale = await request.get('/todos', { headers: { Authorization: token } });
      expect(stale.status()).toBe(401);

      const state = await context.storageState();
      await context.close();
      const restarted = await browser.newContext({ storageState: state });
      const page2 = await restarted.newPage();
      await page2.goto('/');
      await expectLoggedOut(page2);
      await restarted.close();
    });
  }

  test('logout clears client auth even when the server logout call fails', async ({ page, request }) => {
    const email = uniqueEmail();
    await signUp(request, email);
    await uiLogin(page, email, { remember: true });
    await expectLoggedIn(page, email);

    await page.route('**/logout', (route) => route.abort());
    await page.click('#logout-btn');
    await expectLoggedOut(page);
    expect(await storageKeys(page, 'localStorage')).toEqual([]);
    expect(await storageKeys(page, 'sessionStorage')).toEqual([]);
  });

  test('legacy localStorage login (no sessionStorage) is still honoured on startup', async ({ page, request }) => {
    const email = uniqueEmail();
    await signUp(request, email);
    const res = await request.post('/login', { data: { email, password: PASSWORD } });
    const body = await res.json();

    await page.addInitScript(([t, n, e]) => {
      localStorage.setItem('token', t);
      localStorage.setItem('name', n);
      localStorage.setItem('email', e);
    }, [body.token, body.name, body.email]);
    await page.goto('/');
    await expectLoggedIn(page, email);
  });
});
