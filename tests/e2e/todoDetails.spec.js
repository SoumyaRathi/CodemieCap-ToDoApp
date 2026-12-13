const { test, expect } = require('@playwright/test');

async function signUpAndLogin(page) {
  const email = `qa-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const password = 'pw12345';
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await page.click('#auth-toggle-link');
  await page.fill('#auth-name', 'QA User');
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', password);
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-error')).toHaveText(/Signup successful/);
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', password);
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-modal')).toBeHidden();
  await expect(page.locator('#add-todo-btn')).toBeVisible();
}

async function addTodo(page, title, description, dueDate) {
  await page.click('#add-todo-btn');
  await expect(page.locator('#edit-modal')).toBeVisible();
  await page.fill('#edit-title', title);
  await page.fill('#edit-desc', description || `${title} description`);
  if (dueDate) await page.fill('#edit-due-date', dueDate);
  await page.click('#save-edit-btn');
  await expect(page.locator('#edit-modal')).toBeHidden();
  await expect(cardFor(page, title)).toBeVisible();
}

const cardFor = (page, title) =>
  page.locator('.output').filter({ has: page.locator('#title', { hasText: new RegExp(`^${title}$`) }) });

const detailsBtn = (page, title) => cardFor(page, title).locator('.todo-btn.details');

// The dialog fades in with a 40px slide; measure layout only after it has settled.
const settle = (page) => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));

async function api(page, method, url) {
  const token = await page.evaluate(() => sessionStorage.getItem('token') || localStorage.getItem('token'));
  return page.request.fetch(url, { method, headers: { Authorization: token } });
}

async function todoIdByTitle(page, title) {
  const res = await api(page, 'GET', '/todos');
  const todos = await res.json();
  return todos.find((t) => t.title === title).id;
}

test.describe('CAP-14 UI: todo details', () => {
  test.beforeEach(async ({ page }) => {
    await signUpAndLogin(page);
  });

  test('AC1) every todo card has a Details button that opens the details dialog', async ({ page }) => {
    await addTodo(page, 'Open me');
    await expect(page.locator('#details-modal')).toBeHidden();
    const buttons = page.locator('.output .todo-btn.details');
    await expect(buttons).toHaveCount(await page.locator('.output').count());

    await detailsBtn(page, 'Open me').click();
    await expect(page.locator('#details-modal')).toBeVisible();
    await expect(page.locator('#details-modal .modal-content')).toHaveAttribute('role', 'dialog');
    await expect(page.locator('#details-modal')).toHaveAttribute('aria-hidden', 'false');
  });

  test('AC2) header identifies the selected todo and fields show stored data', async ({ page }) => {
    await addTodo(page, 'Todo Alpha', 'Alpha description', '2030-01-15');
    await addTodo(page, 'Todo Beta', 'Beta description');

    await detailsBtn(page, 'Todo Alpha').click();
    await expect(page.locator('#details-modal-title')).toContainText('Todo Alpha');
    await expect(page.locator('#details-modal-title')).not.toContainText('Todo Beta');
    await expect(page.locator('#details-title')).toHaveText('Todo Alpha');
    await expect(page.locator('#details-description')).toHaveText('Alpha description');
    await expect(page.locator('#details-completed')).toHaveText('Active');
    await expect(page.locator('#details-dueDate-row')).toBeVisible();
    await expect(page.locator('#details-dueDate')).toHaveText('1/15/2030');
    await page.click('#details-back');
    await expect(page.locator('#details-modal')).toBeHidden();

    await detailsBtn(page, 'Todo Beta').click();
    await expect(page.locator('#details-modal-title')).toContainText('Todo Beta');
    await expect(page.locator('#details-modal-title')).not.toContainText('Todo Alpha');
    await expect(page.locator('#details-description')).toHaveText('Beta description');
  });

  test('AC2) created/updated timestamps are rendered as real dates and match the card', async ({ page }) => {
    await addTodo(page, 'Timestamps');
    await detailsBtn(page, 'Timestamps').click();
    await expect(page.locator('#details-body')).toBeVisible(); // wait for the fetch to render
    const created = await page.locator('#details-createdAt').innerText();
    const updated = await page.locator('#details-updatedAt').innerText();
    expect(created).not.toMatch(/Invalid Date|undefined|null/);
    expect(updated).not.toMatch(/Invalid Date|undefined|null/);
    const stamp = /^\d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2}:\d{2}\s[AP]M$/; // en-US toLocaleString()
    expect(created).toMatch(stamp);
    expect(updated).toMatch(stamp);
    const cardStamp = await cardFor(page, 'Timestamps').locator('.todo-timestamp').innerText();
    expect(cardStamp).toContain(created);
    expect(cardStamp).toContain(updated);
  });

  test('AC2) completed status is shown for a completed todo', async ({ page }) => {
    await addTodo(page, 'Finish me');
    await cardFor(page, 'Finish me').locator('.todo-btn.toggle').click();
    await expect(cardFor(page, 'Finish me').locator('.status-badge')).toHaveText('Completed');
    await detailsBtn(page, 'Finish me').click();
    await expect(page.locator('#details-completed')).toHaveText('Completed');
  });

  test('AC4) missing optional dueDate renders gracefully (row hidden, no "undefined")', async ({ page }) => {
    await addTodo(page, 'No due date');
    await detailsBtn(page, 'No due date').click();
    await expect(page.locator('#details-title')).toHaveText('No due date');
    await expect(page.locator('#details-dueDate-row')).toBeHidden();
    const text = await page.locator('#details-modal .modal-content').innerText();
    expect(text).not.toMatch(/undefined|null|NaN|Invalid Date/);
  });

  test('AC4) dueDate row is not carried over from a previously opened todo', async ({ page }) => {
    await addTodo(page, 'Has due', 'desc', '2030-05-06');
    await addTodo(page, 'Has none');
    await detailsBtn(page, 'Has due').click();
    await expect(page.locator('#details-dueDate-row')).toBeVisible();
    await page.click('#details-back');
    await detailsBtn(page, 'Has none').click();
    await expect(page.locator('#details-title')).toHaveText('Has none');
    await expect(page.locator('#details-dueDate-row')).toBeHidden();
  });

  test('Review blocker) details view does not show a Priority field', async ({ page }) => {
    await addTodo(page, 'No priority row');
    await detailsBtn(page, 'No priority row').click();
    await expect(page.locator('#details-title')).toHaveText('No priority row');
    await expect(page.locator('#details-priority')).toHaveCount(0);
    await expect(page.locator('#details-modal .details-label', { hasText: 'Priority' })).toHaveCount(0);
  });

  test('AC3) close via x, Back and Escape returns to the list and restores focus', async ({ page }) => {
    await addTodo(page, 'Close me');
    const btn = detailsBtn(page, 'Close me');

    await btn.click();
    await page.click('#details-close');
    await expect(page.locator('#details-modal')).toBeHidden();
    await expect(btn).toBeFocused();

    await btn.click();
    await page.click('#details-back');
    await expect(page.locator('#details-modal')).toBeHidden();
    await expect(btn).toBeFocused();

    await btn.click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#details-modal')).toBeHidden();
    await expect(btn).toBeFocused();
    await expect(cardFor(page, 'Close me')).toBeVisible();
  });

  test('AC3) clicking the overlay closes details; clicking inside the content does not', async ({ page }) => {
    await addTodo(page, 'Overlay todo');
    await detailsBtn(page, 'Overlay todo').click();
    await page.locator('#details-title').click();
    await expect(page.locator('#details-modal')).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(page.locator('#details-modal')).toBeHidden();
  });

  test('AC3) list context (search, filter, sort) is preserved after closing details', async ({ page }) => {
    await addTodo(page, 'Keep alpha');
    await addTodo(page, 'Other beta');
    await page.selectOption('#filter-select', 'active');
    await page.selectOption('#sort-select', 'title');
    await page.fill('#search-input', 'Keep');
    await expect(page.locator('.output')).toHaveCount(1);

    await detailsBtn(page, 'Keep alpha').click();
    await expect(page.locator('#details-modal')).toBeVisible();
    await page.click('#details-back');
    await expect(page.locator('#details-modal')).toBeHidden();

    await expect(page.locator('#search-input')).toHaveValue('Keep');
    await expect(page.locator('#filter-select')).toHaveValue('active');
    await expect(page.locator('#sort-select')).toHaveValue('title');
    await expect(page.locator('.output')).toHaveCount(1);
    await expect(cardFor(page, 'Keep alpha')).toBeVisible();
  });

  test('AC3) not found: stale todo (deleted after list render) shows Not Found with a return action', async ({ page }) => {
    await addTodo(page, 'Soon deleted');
    const id = await todoIdByTitle(page, 'Soon deleted');
    const del = await api(page, 'DELETE', `/todos/${id}`);
    expect(del.status()).toBe(200);

    await detailsBtn(page, 'Soon deleted').click(); // card is still rendered (stale)
    await expect(page.locator('#details-not-found')).toBeVisible();
    await expect(page.locator('#details-not-found')).toContainText('Todo not found');
    await expect(page.locator('#details-body')).toBeHidden();

    await page.click('#details-back-from-not-found');
    await expect(page.locator('#details-modal')).toBeHidden();
    await expect(page.locator('.outputData')).toBeVisible();
    await expect(page.locator('#add-todo-btn')).toBeVisible();
  });

  test('AC3) not found: unknown id opened directly shows Not Found, and a later valid open recovers', async ({ page }) => {
    await addTodo(page, 'Recover');
    await page.evaluate(() => openDetailsModal(999999));
    await expect(page.locator('#details-not-found')).toBeVisible();
    await page.click('#details-back-from-not-found');
    await expect(page.locator('#details-modal')).toBeHidden();

    await detailsBtn(page, 'Recover').click();
    await expect(page.locator('#details-body')).toBeVisible();
    await expect(page.locator('#details-not-found')).toBeHidden();
    await expect(page.locator('#details-title')).toHaveText('Recover');
  });

  test('AC3) error state (server 500) shows a message and a Back to list action', async ({ page }) => {
    await addTodo(page, 'Server error');
    await page.route(/\/todos\/\d+$/, (route) =>
      route.request().method() === 'GET' ? route.fulfill({ status: 500, body: '{}' }) : route.continue()
    );
    await detailsBtn(page, 'Server error').click();
    await expect(page.locator('#details-error')).toBeVisible();
    await expect(page.locator('#details-error-message')).toHaveText('Failed to load todo details.');
    await expect(page.locator('#details-body')).toBeHidden();
    await page.click('#details-back-from-error');
    await expect(page.locator('#details-modal')).toBeHidden();
    await expect(cardFor(page, 'Server error')).toBeVisible();
  });

  test('401) expired/invalid token while opening details shows the login modal', async ({ page }) => {
    await addTodo(page, 'Auth expiry');
    await page.evaluate(() => { authToken = 'invalid-token'; });
    await detailsBtn(page, 'Auth expiry').click();
    await expect(page.locator('#auth-modal')).toBeVisible();
    await expect(page.locator('#details-modal')).toBeHidden();
  });

  const longDesc = 'W'.repeat(400) + ' ' + Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ');

  test('AC4) very long description is fully viewable: wraps, scrolls, dialog stays inside the viewport', async ({ page }) => {
    await addTodo(page, 'Long desc todo', longDesc);
    await detailsBtn(page, 'Long desc todo').click();
    await expect(page.locator('#details-modal')).toBeVisible();
    await expect(page.locator('#details-description')).toHaveText(longDesc);
    await settle(page);

    const vp = page.viewportSize();
    const box = await page.locator('#details-modal .modal-content').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height);

    const metrics = await page.evaluate(() => {
      const f = document.querySelector('.details-fields');
      return { sh: f.scrollHeight, ch: f.clientHeight, sw: f.scrollWidth, cw: f.clientWidth };
    });
    expect(metrics.sh).toBeGreaterThan(metrics.ch); // long content scrolls inside the dialog
    expect(metrics.sw).toBeLessThanOrEqual(metrics.cw); // no horizontal overflow
    await expect(page.locator('#details-back')).toBeInViewport();
    await expect(page.locator('#details-close')).toBeInViewport();
  });

  test('AC4) very long title is fully shown in the header and the Title row', async ({ page }) => {
    const longTitle = 'LongTitle' + 'X'.repeat(250);
    await addTodo(page, longTitle, 'short desc');
    await detailsBtn(page, longTitle).click();
    await expect(page.locator('#details-title')).toHaveText(longTitle);
    await expect(page.locator('#details-modal-title')).toContainText(longTitle);
    const overflowX = await page.evaluate(() => {
      const c = document.querySelector('#details-modal .modal-content');
      return c.scrollWidth > c.clientWidth;
    });
    expect(overflowX).toBe(false);
  });

  test('AC4) very long title does not push the fields or Back button out of the dialog', async ({ page }) => {
    const longTitle = 'LongTitle' + 'X'.repeat(250);
    await addTodo(page, longTitle, longDesc);
    await detailsBtn(page, longTitle).click();
    await expect(page.locator('#details-title')).toHaveText(longTitle);
    await settle(page);

    const vp = page.viewportSize();
    const dialog = await page.locator('#details-modal .modal-content').boundingBox();
    const back = await page.locator('#details-back').boundingBox();
    expect(back.y + back.height).toBeLessThanOrEqual(dialog.y + dialog.height); // Back inside the dialog
    expect(dialog.y).toBeGreaterThanOrEqual(0);
    expect(dialog.y + dialog.height).toBeLessThanOrEqual(vp.height); // dialog inside the viewport
    await expect(page.locator('#details-back')).toBeInViewport({ ratio: 1 }); // fully reachable on screen
    await expect(page.locator('#details-close')).toBeInViewport({ ratio: 1 });
  });

  test('AC4) long description in a narrow (mobile) viewport keeps the dialog inside the screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await addTodo(page, 'Mobile long', 'M'.repeat(500) + ' ' + 'text '.repeat(200));
    await detailsBtn(page, 'Mobile long').click();
    await expect(page.locator('#details-body')).toBeVisible();
    await settle(page);
    const box = await page.locator('#details-modal .modal-content').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    expect(box.height).toBeLessThanOrEqual(640);
    const metrics = await page.evaluate(() => {
      const f = document.querySelector('.details-fields');
      return { sw: f.scrollWidth, cw: f.clientWidth };
    });
    expect(metrics.sw).toBeLessThanOrEqual(metrics.cw);
    await expect(page.locator('#details-back')).toBeInViewport();
  });

  test('AC4) existing interactions still work after closing details (edit, toggle, delete)', async ({ page }) => {
    await addTodo(page, 'Interact');
    await detailsBtn(page, 'Interact').click();
    await page.click('#details-back');
    await expect(page.locator('#details-modal')).toBeHidden();

    // edit
    await cardFor(page, 'Interact').locator('.todo-btn.edit').click();
    await expect(page.locator('#edit-modal')).toBeVisible();
    await page.fill('#edit-title', 'Interact edited');
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(cardFor(page, 'Interact edited')).toBeVisible();

    // details reflects the edit
    await detailsBtn(page, 'Interact edited').click();
    await expect(page.locator('#details-title')).toHaveText('Interact edited');
    await expect(page.locator('#details-modal-title')).toContainText('Interact edited');
    await page.keyboard.press('Escape');

    // toggle
    await cardFor(page, 'Interact edited').locator('.todo-btn.toggle').click();
    await expect(cardFor(page, 'Interact edited').locator('.status-badge')).toHaveText('Completed');

    // delete
    page.once('dialog', (d) => d.accept());
    await cardFor(page, 'Interact edited').locator('.todo-btn.delete').click();
    await expect(cardFor(page, 'Interact edited')).toHaveCount(0);
  });

  test('AC4) outside-click and Escape handling still works for the edit and auth modals', async ({ page }) => {
    await page.click('#add-todo-btn');
    await expect(page.locator('#edit-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#edit-modal')).toBeHidden();

    await page.evaluate(() => showAuthModal(false));
    await expect(page.locator('#auth-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#auth-modal')).toBeHidden();
  });

  test('AC4) Escape closes only the details dialog when it is open', async ({ page }) => {
    await addTodo(page, 'Escape order');
    await detailsBtn(page, 'Escape order').click();
    await expect(page.locator('#details-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#details-modal')).toBeHidden();
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(page.locator('#auth-modal')).toBeHidden();
    await expect(page.locator('#add-todo-btn')).toBeVisible();
  });
});
