const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap14-api-'));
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

const auth = (req, t = token) => req.set('Authorization', t);

const create = (body, t = token) =>
  auth(request(app).post('/todos'), t).send({ completed: false, description: 'desc', ...body });

beforeEach(async () => {
  token = await newUser();
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('CAP-14 API: GET /todos/:id (todo details)', () => {
  describe('AC2 Display - complete stored information', () => {
    test('200 with the full stored todo payload for the owner', async () => {
      const created = await create({ title: 'Details todo', description: 'Details description' });
      expect(created.status).toBe(201);

      const res = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(res.status).toBe(200);
      expect(res.body).toEqual(created.body);
      expect(res.body).toMatchObject({
        id: created.body.id,
        title: 'Details todo',
        description: 'Details description',
        completed: false,
      });
      expect(typeof res.body.createdAt).toBe('string');
      expect(typeof res.body.updatedAt).toBe('string');
      expect(Number.isNaN(Date.parse(res.body.createdAt))).toBe(false);
      expect(Number.isNaN(Date.parse(res.body.updatedAt))).toBe(false);
    });

    test('completed status is reflected after toggle', async () => {
      const created = await create({ title: 'Toggle me' });
      await auth(request(app).patch(`/todos/${created.body.id}/toggle`)).expect(200);

      const res = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(res.status).toBe(200);
      expect(res.body.completed).toBe(true);
    });

    test('returns the requested todo, not another todo of the same user', async () => {
      const a = await create({ title: 'First' });
      const b = await create({ title: 'Second' });
      const res = await auth(request(app).get(`/todos/${b.body.id}`));
      expect(res.body.id).toBe(b.body.id);
      expect(res.body.title).toBe('Second');
      expect(res.body.id).not.toBe(a.body.id);
    });
  });

  describe('AC4 Optional field: dueDate', () => {
    test('absent dueDate: 200 and no dueDate key (no crash)', async () => {
      const created = await create({ title: 'No due' });
      const res = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(res.status).toBe(200);
      expect(res.body).not.toHaveProperty('dueDate');
    });

    test('present dueDate is returned exactly as stored', async () => {
      const created = await create({ title: 'With due', dueDate: '2030-01-15' });
      const res = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(res.status).toBe(200);
      expect(res.body.dueDate).toBe('2030-01-15');
    });
  });

  describe('AC3 Not found', () => {
    test('404 with error payload for a non-existent id', async () => {
      const res = await auth(request(app).get('/todos/999999'));
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Record Not Found!' });
    });

    test('404 for a non-numeric id', async () => {
      const res = await auth(request(app).get('/todos/not-a-number'));
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    test('404 for a deleted todo (stale link)', async () => {
      const created = await create({ title: 'Delete me' });
      await auth(request(app).get(`/todos/${created.body.id}`)).expect(200);
      await auth(request(app).delete(`/todos/${created.body.id}`)).expect(200);

      const res = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    test("404 for another user's todo (no data leak)", async () => {
      const created = await create({ title: 'Private todo' });
      const otherToken = await newUser();
      const res = await auth(request(app).get(`/todos/${created.body.id}`), otherToken);
      expect(res.status).toBe(404);
      expect(JSON.stringify(res.body)).not.toContain('Private todo');
    });
  });

  describe('Auth (401)', () => {
    test('401 when the Authorization header is missing', async () => {
      const created = await create({ title: 'Needs auth' });
      const res = await request(app).get(`/todos/${created.body.id}`);
      expect(res.status).toBe(401);
    });

    test('401 when the token is invalid', async () => {
      const created = await create({ title: 'Needs valid auth' });
      const res = await auth(request(app).get(`/todos/${created.body.id}`), 'invalid-token');
      expect(res.status).toBe(401);
    });

    test('401 after logout invalidates the token', async () => {
      const created = await create({ title: 'Logout check' });
      await auth(request(app).post('/logout')).expect(200);
      const res = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(res.status).toBe(401);
    });
  });

  describe('AC4 Boundary: very long text', () => {
    test('long title and description are returned unmodified', async () => {
      const title = 'T'.repeat(500);
      const description = ('lorem ipsum ' + 'D'.repeat(300) + ' ').repeat(40);
      const created = await create({ title, description });
      expect(created.status).toBe(201);

      const res = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(res.status).toBe(200);
      expect(res.body.title).toBe(title);
      expect(res.body.description).toBe(description);
    });
  });

  describe('AC4 Non-functional: existing behaviour unaffected', () => {
    test('list endpoint still returns the todo and the details match the list item', async () => {
      const created = await create({ title: 'In list', dueDate: '2030-03-04' });
      const list = await auth(request(app).get('/todos'));
      expect(list.status).toBe(200);
      const item = list.body.find((t) => t.id === created.body.id);
      expect(item).toBeDefined();

      const details = await auth(request(app).get(`/todos/${created.body.id}`));
      expect(details.body).toEqual(item);
    });
  });
});
