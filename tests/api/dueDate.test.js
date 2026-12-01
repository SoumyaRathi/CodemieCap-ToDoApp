const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap4-api-'));
process.env.TODOS_FILE = path.join(tmpDir, 'todos.json');
process.env.USERS_FILE = path.join(tmpDir, 'users.json');
process.env.SESSIONS_FILE = path.join(tmpDir, 'sessions.json');
fs.writeFileSync(process.env.TODOS_FILE, '[]');
fs.writeFileSync(process.env.USERS_FILE, '[]');
fs.writeFileSync(process.env.SESSIONS_FILE, '{}');

const app = require('../../todoServer');

let token;

async function newUser() {
  const email = `qa-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  await request(app).post('/signup').send({ name: 'QA', email, password: 'pw12345' }).expect(201);
  const res = await request(app).post('/login').send({ email, password: 'pw12345' }).expect(200);
  return res.body.token;
}

const auth = (req) => req.set('Authorization', token);

const create = (body) =>
  auth(request(app).post('/todos')).send({ completed: false, description: 'desc', ...body });

beforeEach(async () => {
  token = await newUser();
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('CAP-4 API: due date', () => {
  test('A) create todo with dueDate persists it', async () => {
    const res = await create({ title: 'With due', dueDate: '2030-01-15' });
    expect(res.status).toBe(201);
    expect(res.body.dueDate).toBe('2030-01-15');

    const list = await auth(request(app).get('/todos'));
    const found = list.body.find((t) => t.id === res.body.id);
    expect(found).toBeDefined();
    expect(found.dueDate).toBe('2030-01-15');
  });

  test('B) editing dueDate updates the persisted value', async () => {
    const created = await create({ title: 'Edit me', dueDate: '2030-01-15' });
    const put = await auth(request(app).put(`/todos/${created.body.id}`)).send({
      title: 'Edit me',
      description: 'desc',
      completed: false,
      dueDate: '2030-02-01',
    });
    expect(put.status).toBe(200);
    expect(put.body.dueDate).toBe('2030-02-01');

    const get = await auth(request(app).get(`/todos/${created.body.id}`));
    expect(get.status).toBe(200);
    expect(get.body.dueDate).toBe('2030-02-01');
  });

  test.each([
    ['empty string', ''],
    ['null', null],
  ])('C) clearing dueDate with %s removes it', async (_label, clearValue) => {
    const created = await create({ title: 'Clear me', dueDate: '2030-01-15' });
    const put = await auth(request(app).put(`/todos/${created.body.id}`)).send({
      title: 'Clear me',
      description: 'desc',
      completed: false,
      dueDate: clearValue,
    });
    expect(put.status).toBe(200);
    expect(put.body.dueDate).toBeUndefined();

    const get = await auth(request(app).get(`/todos/${created.body.id}`));
    expect(get.status).toBe(200);
    expect(get.body).not.toHaveProperty('dueDate');
  });

  test('D) sort=dueDate is ascending with missing due dates last', async () => {
    await create({ title: 'later', dueDate: '2030-01-10' });
    await create({ title: 'none' });
    await create({ title: 'sooner', dueDate: '2030-01-05' });

    const res = await auth(request(app).get('/todos?sort=dueDate'));
    expect(res.status).toBe(200);
    const ours = res.body.filter((t) => ['later', 'none', 'sooner'].includes(t.title));
    expect(ours.map((t) => t.title)).toEqual(['sooner', 'later', 'none']);
    expect(ours.map((t) => t.dueDate)).toEqual(['2030-01-05', '2030-01-10', undefined]);
  });

  test.each([
    ['impossible month/day', '2030-13-40'],
    ['not a date', 'not-a-date'],
    ['non-existent calendar day', '2026-02-30'],
  ])('E) invalid dueDate (%s) is rejected with field=dueDate', async (_label, bad) => {
    const res = await create({ title: 'Bad due', dueDate: bad });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('dueDate');
    expect(res.body.error).toMatch(/invalid dueDate/i);
    expect(res.body.error).toMatch(/YYYY-MM-DD/);
  });

  test('E) invalid dueDate on update is rejected with field=dueDate', async () => {
    const created = await create({ title: 'Update bad', dueDate: '2030-01-15' });
    const res = await auth(request(app).put(`/todos/${created.body.id}`)).send({
      title: 'Update bad',
      description: 'desc',
      completed: false,
      dueDate: 'not-a-date',
    });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('dueDate');
    expect(res.body.error).toMatch(/YYYY-MM-DD/);

    const get = await auth(request(app).get(`/todos/${created.body.id}`));
    expect(get.body.dueDate).toBe('2030-01-15');
  });
});
