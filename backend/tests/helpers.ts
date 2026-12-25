import { AddressInfo } from 'net';
import { Server } from 'http';
import createApp from '../src/app';
import db from '../src/database/db';
import { UserRole } from '../src/types';
import { generateAccessToken } from '../src/utils/jwt';

let server: Server;
let counter = 0;

export const startApi = async (): Promise<void> => {
  await new Promise<void>((resolve) => {
    server = createApp().listen(0, resolve);
  });
};

export const stopApi = async (): Promise<void> => {
  await new Promise((resolve) => server.close(resolve));
  await db.close();
};

export const call = async (
  token: string | null,
  method: string,
  path: string,
  body?: unknown
): Promise<{ status: number; body: any }> => {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Connection: 'close',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

export const createUser = async (role = UserRole.CUSTOMER): Promise<string> => {
  const email = `user-${process.pid}-${Date.now()}-${counter++}@example.com`;
  const { rows } = await db.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, 'x', $2) RETURNING user_id`,
    [email, role]
  );
  return generateAccessToken({ user_id: rows[0].user_id, email, role });
};

/** A slot starting this many hours from now, on a pickup location of its own. */
export const createSlot = async (
  hoursAhead: number,
  capacity: { weight?: number; volume?: number; shipments?: number; active?: boolean } = {}
): Promise<string> => {
  const { rows } = await db.query(
    `WITH pickup AS (
       INSERT INTO locations (type, name, address) VALUES ('csf', 'Test CSF', 'JFK') RETURNING location_id
     ), start AS (
       SELECT (now() + make_interval(secs => $1::float8 * 3600)) AT TIME ZONE 'America/New_York' AS at
     )
     INSERT INTO time_slots (date, start_time, end_time, pickup_location_id, delivery_location_id,
                             capacity_weight, capacity_volume, capacity_shipments, active)
     SELECT at::date, at::time, (at + interval '1 hour')::time, pickup.location_id,
            (SELECT location_id FROM locations WHERE code = 'JFK-CES-MAIN'), $2, $3, $4, $5
     FROM pickup, start
     RETURNING slot_id`,
    [
      hoursAhead,
      capacity.weight ?? 1000,
      capacity.volume ?? 15,
      capacity.shipments ?? 5,
      capacity.active ?? true,
    ]
  );
  return rows[0].slot_id;
};

export const shipment = (weight = 50, volume = 1) => ({ weight, volume });

export const slotRow = async (slotId: string): Promise<any> =>
  (await db.query('SELECT * FROM time_slots WHERE slot_id = $1', [slotId])).rows[0];
