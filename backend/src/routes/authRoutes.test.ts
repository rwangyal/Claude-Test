import { Server } from 'http';
import { AddressInfo } from 'net';
import createApp from '../app';
import { generateAccessToken } from '../utils/jwt';
import { UserRole } from '../types';

// In-memory stand-in for the users table. It records whichever columns the
// INSERT names, so a write to role or company_id is visible to the assertions.
type Row = Record<string, unknown>;
const mockUsers: Row[] = [];

jest.mock('../database/db', () => {
  const query = async (sql: string, params: unknown[] = []) => {
    const insert = sql.match(/INSERT INTO users \(([^)]*)\)/);
    if (insert) {
      const row: Row = {};
      insert[1].split(',').forEach((column, i) => {
        row[column.trim()] = params[i];
      });
      mockUsers.push(row);
      return { rows: [row] };
    }
    if (/FROM users WHERE email/.test(sql)) {
      return { rows: mockUsers.filter((user) => user.email === params[0]) };
    }
    return { rows: [] };
  };
  return { __esModule: true, default: { query }, db: { query } };
});

jest.mock('../utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const COMPANY_ID = '3f2b8c1e-5d47-4a90-8b6e-1c2d3e4f5a6b';

const account = {
  email: 'new.user@example.com',
  password: 'Test@1234',
  first_name: 'New',
  last_name: 'User',
};

let server: Server;
let baseUrl: string;

const post = async (path: string, body: unknown, token?: string) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as any };
};

const tokenFor = (role: UserRole) =>
  generateAccessToken({ user_id: `${role}-id`, email: `${role}@example.com`, role });

beforeAll((done) => {
  server = createApp().listen(0, '127.0.0.1', () => {
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/auth`;
    done();
  });
});

afterAll((done) => {
  server.close(done);
});

beforeEach(() => {
  mockUsers.length = 0;
});

describe('POST /auth/register', () => {
  it.each(['driver', 'operations', 'admin'])(
    'creates a customer when the caller asks for %s',
    async (role) => {
      const { status, body } = await post('/register', { ...account, role });

      expect(status).toBe(201);
      expect(mockUsers).toHaveLength(1);
      expect(mockUsers[0].role).toBe('customer');
      expect(body.data.user.role).toBe('customer');

      const staff = await post(
        '/staff',
        { ...account, email: 'second@example.com', role: 'admin' },
        body.data.tokens.accessToken
      );
      expect(staff.status).toBe(403);
      expect(mockUsers).toHaveLength(1);
    }
  );

  it('ignores a company_id sent by the caller', async () => {
    const { status, body } = await post('/register', { ...account, company_id: COMPANY_ID });

    expect(status).toBe(201);
    expect(mockUsers).toHaveLength(1);
    expect(mockUsers[0].company_id).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain(COMPANY_ID);
  });

  it('accepts the blank phone the registration form submits', async () => {
    const { status } = await post('/register', { ...account, phone: '' });

    expect(status).toBe(201);
    expect(mockUsers[0].phone).toBeUndefined();
  });
});

describe('POST /auth/staff', () => {
  it.each(['driver', 'operations', 'admin'])('lets an admin create a %s', async (role) => {
    const { status, body } = await post(
      '/staff',
      { ...account, role },
      tokenFor(UserRole.ADMIN)
    );

    expect(status).toBe(201);
    expect(mockUsers).toHaveLength(1);
    expect(mockUsers[0].role).toBe(role);
    expect(body.data.user.role).toBe(role);
    expect(body.data.user.password_hash).toBeUndefined();
    expect(body.data.tokens).toBeUndefined();
  });

  it.each([UserRole.CUSTOMER, UserRole.DRIVER, UserRole.OPERATIONS])(
    'refuses a %s',
    async (role) => {
      const { status } = await post('/staff', { ...account, role: 'admin' }, tokenFor(role));

      expect(status).toBe(403);
      expect(mockUsers).toHaveLength(0);
    }
  );

  it('refuses a caller with no token', async () => {
    const { status } = await post('/staff', { ...account, role: 'driver' });

    expect(status).toBe(401);
    expect(mockUsers).toHaveLength(0);
  });

  it.each([undefined, 'customer', 'superuser'])('rejects role %s', async (role) => {
    const { status } = await post('/staff', { ...account, role }, tokenFor(UserRole.ADMIN));

    expect(status).toBe(400);
    expect(mockUsers).toHaveLength(0);
  });
});
