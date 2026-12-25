export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://wfs_user:wfs_password_dev@localhost:5432/wfs_shuttle_test';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.LOG_LEVEL = 'error';
process.env.RATE_LIMIT_MAX_REQUESTS = '100000';
