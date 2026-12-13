const { test, expect } = require('@playwright/test');

const PASSWORD = 'pw12345';

async function login(page, email) {
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', PASSWORD);
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-modal')).toBeHidden();
  await expect(page.locator('#add-todo-btn')).toBeVisible();
}

async function signUpAndLogin(page) {
  const email = `qa-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  await page.goto('/');
  await expect(page.locator('#auth-modal')).toBeVisible();
  await page.click('#auth-toggle-link');
  await page.fill('#auth-name', 'QA User');
  await page.fill('#auth-email', email);
  await page.fill('#auth-password', PASSWORD);
  await page.click('#auth-submit-btn');
  await expect(page.locator('#auth-error')).toHaveText(/Signup successful/);
  await login(page, email);
}

const cardFor = (page, title) =>
  page.locator('.output').filter({ has: page.locator('#title', { hasText: new RegExp(`^${title}$`) }) });

async function addTodo(page, title, priority) {
  await page.click('#add-todo-btn');
  await expect(page.locator('#edit-modal')).toBeVisible();
  await page.fill('#edit-title', title);
  await page.fill('#edit-desc', `${title} description`);
  if (priority) await page.selectOption('#edit-priority', priority);
  await page.click('#save-edit-btn');
  await expect(page.locator('#edit-modal')).toBeHidden();
  await expect(cardFor(page, title)).toBeVisible();
}

const visibleTitles = (page) => page.locator('.output #title').allTextContents();

// Waits for the list request triggered by changing a dropdown, then for the render to settle.
async function choose(page, selector, value) {
  const responded = page.waitForResponse((r) => r.url().includes('/todos?') && r.request().method() === 'GET');
  await page.selectOption(selector, value);
  const resp = await responded;
  await page.waitForLoadState('networkidle');
  return resp;
}

test.describe('CAP-13 UI: todo priority', () => {
  test.beforeEach(async ({ page }) => {
    await signUpAndLogin(page);
  });

  test('AC1) create without choosing a priority: modal defaults to Medium and card shows Medium', async ({ page }) => {
    await page.click('#add-todo-btn');
    await expect(page.locator('#edit-priority')).toHaveValue('Medium');
    await page.fill('#edit-title', 'Default prio');
    await page.fill('#edit-desc', 'desc');
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(cardFor(page, 'Default prio').locator('.priority-badge')).toHaveText('Priority: Medium');
    await expect(cardFor(page, 'Default prio').locator('.priority-badge')).toHaveClass(/medium/);
  });

  test('AC2) create with High: card shows High badge, and it persists after reload', async ({ page }) => {
    await addTodo(page, 'Urgent job', 'High');
    await expect(cardFor(page, 'Urgent job').locator('.priority-badge')).toHaveText('Priority: High');
    await expect(cardFor(page, 'Urgent job').locator('.priority-badge')).toHaveClass(/high/);
    await page.reload();
    await expect(cardFor(page, 'Urgent job').locator('.priority-badge')).toHaveText('Priority: High');
  });

  test('AC3) edit Low -> Medium: modal preselects Low and the badge updates', async ({ page }) => {
    await addTodo(page, 'Chill task', 'Low');
    await expect(cardFor(page, 'Chill task').locator('.priority-badge')).toHaveText('Priority: Low');

    await cardFor(page, 'Chill task').locator('.todo-btn.edit').click();
    await expect(page.locator('#edit-modal')).toBeVisible();
    await expect(page.locator('#edit-priority')).toHaveValue('Low');
    await page.selectOption('#edit-priority', 'Medium');
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(cardFor(page, 'Chill task').locator('.priority-badge')).toHaveText('Priority: Medium');
    await page.reload();
    await expect(cardFor(page, 'Chill task').locator('.priority-badge')).toHaveText('Priority: Medium');
  });

  test('AC4) filter dropdown High shows only High todos', async ({ page }) => {
    await addTodo(page, 'T low', 'Low');
    await addTodo(page, 'T med', 'Medium');
    await addTodo(page, 'T high', 'High');

    const resp = await choose(page, '#filter-select', 'high');
    expect(new URL(resp.url()).searchParams.get('filter')).toBe('high');
    await expect(page.locator('.output')).toHaveCount(1);
    await expect(cardFor(page, 'T high')).toBeVisible();
    await expect(page.locator('.priority-badge')).toHaveText(['Priority: High']);
    await expect(cardFor(page, 'T low')).toHaveCount(0);
    await expect(cardFor(page, 'T med')).toHaveCount(0);
    expect(await visibleTitles(page)).toEqual(['T high']);
  });

  test('AC4) filter dropdown offers only the High priority option (no Medium/Low filters)', async ({ page }) => {
    const options = await page.locator('#filter-select option').allTextContents();
    expect(options).toContain('High');
    expect(options).not.toContain('Medium');
    expect(options).not.toContain('Low');
  });

  test('AC5) filter dropdown All shows every priority, and sends filter=all', async ({ page }) => {
    await addTodo(page, 'A low', 'Low');
    await addTodo(page, 'A med', 'Medium');
    await addTodo(page, 'A high', 'High');

    await choose(page, '#filter-select', 'high');
    await expect(page.locator('.output')).toHaveCount(1);

    const resp = await choose(page, '#filter-select', 'all');
    expect(new URL(resp.url()).searchParams.get('filter')).toBe('all');
    for (const t of ['A low', 'A med', 'A high']) await expect(cardFor(page, t)).toBeVisible();
    const badges = await page.locator('.priority-badge').allTextContents();
    expect(badges).toEqual(expect.arrayContaining(['Priority: Low', 'Priority: Medium', 'Priority: High']));
  });

  test('AC6) sort by priority orders High, then Medium, then Low', async ({ page }) => {
    await addTodo(page, 'S low', 'Low');
    await addTodo(page, 'S high', 'High');
    await addTodo(page, 'S med', 'Medium');

    const resp = await choose(page, '#sort-select', 'priority');
    expect(new URL(resp.url()).searchParams.get('sort')).toBe('priority');
    const mine = (await visibleTitles(page)).filter((t) => t.startsWith('S '));
    expect(mine).toEqual(['S high', 'S med', 'S low']);
    const ranks = { High: 3, Medium: 2, Low: 1 };
    const shown = (await page.locator('.priority-badge').allTextContents()).map((b) => ranks[b.replace('Priority: ', '')]);
    expect(shown).toEqual(shown.slice().sort((a, b) => b - a));
  });

  test('AC7) an invalid priority sent by the UI is rejected inline and nothing is saved', async ({ page }) => {
    await page.click('#add-todo-btn');
    await page.fill('#edit-title', 'Bad prio');
    await page.fill('#edit-desc', 'desc');
    // Force a value outside the allowed set (as if tampered via devtools).
    await page.evaluate(() => {
      const sel = document.getElementById('edit-priority');
      const opt = document.createElement('option');
      opt.value = 'Urgent';
      opt.textContent = 'Urgent';
      sel.appendChild(opt);
      sel.value = 'Urgent';
    });
    await page.click('#save-edit-btn');
    await expect(page.locator('#todo-modal-error')).toBeVisible();
    await expect(page.locator('#todo-modal-error')).toContainText(/Invalid priority/i);
    await expect(page.locator('#edit-modal')).toBeVisible();
    await page.click('#close-modal');
    await expect(cardFor(page, 'Bad prio')).toHaveCount(0);
  });
});

test.describe('CAP-13 UI: legacy todo without priority', () => {
  test('AC8) a todo seeded without a priority field is displayed as Medium', async ({ page }) => {
    await login(page, 'legacy@example.com');
    const card = cardFor(page, 'Legacy todo without priority');
    await expect(card).toBeVisible();
    await expect(card.locator('.priority-badge')).toHaveText('Priority: Medium');
    await expect(card.locator('.priority-badge')).toHaveClass(/medium/);

    await card.locator('.todo-btn.edit').click();
    await expect(page.locator('#edit-priority')).toHaveValue('Medium');
  });
});
