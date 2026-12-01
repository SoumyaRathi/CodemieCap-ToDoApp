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

async function addTodo(page, title, dueDate) {
  await page.click('#add-todo-btn');
  await expect(page.locator('#edit-modal')).toBeVisible();
  await page.fill('#edit-title', title);
  await page.fill('#edit-desc', `${title} description`);
  if (dueDate) await page.fill('#edit-due-date', dueDate);
  await page.click('#save-edit-btn');
  await expect(page.locator('#edit-modal')).toBeHidden();
  await expect(cardFor(page, title)).toBeVisible();
}

const cardFor = (page, title) =>
  page.locator('.output').filter({ has: page.locator('#title', { hasText: new RegExp(`^${title}$`) }) });

test.describe('CAP-4 UI: due date', () => {
  test.beforeEach(async ({ page }) => {
    await signUpAndLogin(page);
  });

  test('1) create todo with due date shows it on the card', async ({ page }) => {
    await page.click('#add-todo-btn');
    await expect(page.locator('#edit-due-date')).toBeVisible();
    await expect(page.locator('#edit-due-date')).toHaveValue('');
    await page.click('#close-modal');
    await expect(page.locator('#edit-modal')).toBeHidden();

    await addTodo(page, 'Dated todo', '2030-01-15');
    await expect(cardFor(page, 'Dated todo').locator('.todo-due-date')).toHaveText('Due: 1/15/2030');

    await addTodo(page, 'Undated todo');
    await expect(cardFor(page, 'Undated todo').locator('.todo-due-date')).toHaveCount(0);
  });

  test('2) edit: change due date, then clear it', async ({ page }) => {
    await addTodo(page, 'Editable', '2030-01-15');
    const card = cardFor(page, 'Editable');

    await card.getByRole('button', { name: 'Edit' }).click();
    await expect(page.locator('#edit-due-date')).toHaveValue('2030-01-15');
    await page.fill('#edit-due-date', '2030-02-01');
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(card.locator('.todo-due-date')).toHaveText('Due: 2/1/2030');

    await card.getByRole('button', { name: 'Edit' }).click();
    await expect(page.locator('#edit-due-date')).toHaveValue('2030-02-01');
    await page.fill('#edit-due-date', '');
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(card.locator('.todo-due-date')).toHaveCount(0);

    await page.reload();
    await expect(cardFor(page, 'Editable')).toBeVisible();
    await expect(cardFor(page, 'Editable').locator('.todo-due-date')).toHaveCount(0);
  });

  test('3) sort by Due date orders ascending with no-due-date last', async ({ page }) => {
    await addTodo(page, 'Later', '2030-03-10');
    await addTodo(page, 'NoDate');
    await addTodo(page, 'Sooner', '2030-01-05');

    await expect(page.locator('#sort-select option[value="dueDate"]')).toHaveText('Sort by Due date');
    await page.selectOption('#sort-select', 'dueDate');
    await expect(page.locator('.output #title').filter({ hasText: /^(Sooner|Later|NoDate)$/ }))
      .toHaveText(['Sooner', 'Later', 'NoDate']);
  });

  test('4) API rejection of due date is shown inline and the modal stays open', async ({ page }) => {
    await page.route('**/todos', async (route) => {
      const req = route.request();
      if (req.method() !== 'POST') return route.continue();
      const body = JSON.parse(req.postData());
      await route.continue({ postData: JSON.stringify({ ...body, dueDate: '2030-13-40' }) });
    });

    await page.click('#add-todo-btn');
    await page.fill('#edit-title', 'Bad date todo');
    await page.fill('#edit-desc', 'desc');
    await page.fill('#edit-due-date', '2030-01-15');
    await page.click('#save-edit-btn');

    const error = page.locator('#todo-modal-error');
    await expect(error).toBeVisible();
    await expect(error).toContainText(/Invalid dueDate/i);
    await expect(error).toContainText('YYYY-MM-DD');
    await expect(page.locator('#edit-modal')).toBeVisible();
    await expect(page.locator('#edit-title')).toHaveValue('Bad date todo');
    await expect(page.locator('#edit-due-date')).toHaveClass(/input-error/);

    await page.unroute('**/todos');
    await page.click('#save-edit-btn');
    await expect(page.locator('#edit-modal')).toBeHidden();
    await expect(cardFor(page, 'Bad date todo').locator('.todo-due-date')).toHaveText('Due: 1/15/2030');
  });
});
