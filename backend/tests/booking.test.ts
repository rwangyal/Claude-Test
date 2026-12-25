import db from '../src/database/db';
import { seedTimeSlots } from '../src/database/seed';
import { UserRole } from '../src/types';
import { call, createSlot, createUser, shipment, slotRow, startApi, stopApi } from './helpers';

let customer: string;

beforeAll(async () => {
  await startApi();
  customer = await createUser();
});
afterAll(stopApi);

const book = (slotId: string, shipments: unknown[] = [shipment()], token = customer, extra = {}) =>
  call(token, 'POST', '/bookings', { slot_id: slotId, shipments, ...extra });

describe('creating a booking', () => {
  it('stores the shipments, the server price and the space used', async () => {
    const slotId = await createSlot(48);
    const { status, body } = await book(slotId, [
      { ...shipment(100.4, 1.2), awb_number: '176-12345675', pieces: 3, hazmat: true },
      shipment(20.3, 0.5),
    ], customer, { total_amount: 1, pickup_contact_name: 'Dana' });

    expect(status).toBe(201);
    expect(body.data.booking).toMatchObject({
      status: 'confirmed',
      payment_status: 'unpaid',
      shipment_count: 2,
      total_weight: 120.7,
      total_volume: 1.7,
      subtotal: 185,
      total_amount: 201.42,
      pickup_contact_name: 'Dana',
    });
    expect(body.data.booking.booking_number).toMatch(/^BK-\d{8}-\d+$/);
    expect(body.data.booking.shipments[0]).toMatchObject({
      awb_number: '176-12345675', pieces: 3, weight: 100.4, hazmat: true,
    });
    expect(await slotRow(slotId)).toMatchObject({ booked_count: 2, booked_weight: 121, booked_volume: 2 });
  });

  it.each([
    ['no shipments', []],
    ['zero weight', [shipment(0)]],
    ['negative volume', [shipment(10, -1)]],
    ['more than two decimals', [shipment(10.001)]],
    ['more shipments than the setting allows', Array(6).fill(shipment(1, 0.1))],
  ])('refuses %s', async (_name, shipments) => {
    expect((await book(await createSlot(48, { shipments: 50 }), shipments)).status).toBe(400);
  });

  it('refuses slots inside the lead time, beyond the advance limit, inactive or unknown', async () => {
    expect((await book(await createSlot(1.9))).status).toBe(409);
    expect((await book(await createSlot(2.1))).status).toBe(201);
    expect((await book(await createSlot(30 * 24 + 1))).status).toBe(409);
    expect((await book(await createSlot(48, { active: false }))).status).toBe(409);
    expect((await book('00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });

  it('refuses when the price differs from the one the customer saw', async () => {
    const slotId = await createSlot(48);
    expect((await book(slotId, [shipment()], customer, { expected_total: 90 })).status).toBe(409);
    expect((await book(slotId, [shipment()], customer, { expected_total: 92.54 })).status).toBe(201);
  });
});

describe('capacity', () => {
  it.each([
    ['shipment count', { shipments: 3 }, [shipment(10, 0.5)], 3],
    ['weight', { weight: 100, shipments: 50 }, [shipment(33.3, 0.1)], 3],
    ['volume', { volume: 1, shipments: 50 }, [shipment(1, 0.3)], 3],
  ])('holds on %s when ten customers book at once', async (_name, capacity, shipments, fits) => {
    const slotId = await createSlot(48, capacity);
    const customers = await Promise.all(Array.from({ length: 10 }, () => createUser()));
    const results = await Promise.all(customers.map((token) => book(slotId, shipments, token)));

    expect(results.filter((r) => r.status === 201)).toHaveLength(fits);
    expect(results.filter((r) => r.status === 409)).toHaveLength(10 - fits);

    const { rows } = await db.query(
      'SELECT COUNT(*)::int AS bookings FROM bookings WHERE slot_id = $1', [slotId]
    );
    expect(rows[0].bookings).toBe(fits);
    expect((await slotRow(slotId)).booked_count).toBe(fits);
  });

  it('fills to exactly the limit, then reopens when a booking is cancelled', async () => {
    const slotId = await createSlot(48, { shipments: 2 });
    const first = await book(slotId, [shipment(), shipment()]);
    expect(await slotRow(slotId)).toMatchObject({ status: 'full', booked_count: 2 });
    expect((await book(slotId)).status).toBe(409);

    await call(customer, 'POST', `/bookings/${first.body.data.booking.booking_id}/cancel`, {});
    expect(await slotRow(slotId)).toMatchObject({
      status: 'open', booked_count: 0, booked_weight: 0, booked_volume: 0,
    });
    expect((await book(slotId)).status).toBe(201);
  });
});

describe('listing slots', () => {
  it('shows bookable slots with what is left, and hides the rest', async () => {
    const open = await createSlot(48, { weight: 100 });
    const full = await createSlot(48, { shipments: 1 });
    const hidden = await Promise.all([
      createSlot(1), createSlot(31 * 24), createSlot(48, { active: false }),
    ]);
    await book(open, [shipment(30.5, 0.25)]);
    await book(full);

    const { body } = await call(customer, 'GET', '/slots');
    const find = (id: string) => body.data.slots.find((slot: any) => slot.slot_id === id);

    expect(find(open)).toMatchObject({
      available: true, remaining_weight: 69.5, remaining_volume: 14.75, remaining_shipments: 4,
    });
    expect(find(full)).toMatchObject({ available: false, remaining_shipments: 0 });
    hidden.forEach((id) => expect(find(id)).toBeUndefined());
    expect(Date.parse(find(open).starts_at)).toBeGreaterThan(Date.now() + 47 * 3600_000);
    expect(Date.parse(find(open).starts_at)).toBeLessThan(Date.now() + 49 * 3600_000);
  });

  it('filters by date and rejects impossible dates', async () => {
    await createSlot(48);
    const { body } = await call(customer, 'GET', '/slots?from=2000-01-01&to=2000-01-02');
    expect(body.data.slots).toEqual([]);
    expect((await call(customer, 'GET', '/slots?from=2026-02-30')).status).toBe(400);
  });

  it('creates sample slots once', async () => {
    expect(await seedTimeSlots(2)).toBeGreaterThan(0);
    expect(await seedTimeSlots(2)).toBe(0);
  });
});

describe('ownership', () => {
  it("keeps one customer out of another's bookings", async () => {
    const other = await createUser();
    const { body } = await book(await createSlot(48));
    const id = body.data.booking.booking_id;

    expect((await call(other, 'GET', `/bookings/${id}`)).status).toBe(404);
    expect((await call(other, 'POST', `/bookings/${id}/cancel`, {})).status).toBe(404);
    expect((await call(other, 'GET', '/bookings')).body.data.bookings).toEqual([]);
    expect((await call(customer, 'GET', `/bookings/${id}`)).body.data.booking.status).toBe('confirmed');
  });

  it('requires a signed-in customer', async () => {
    const driver = await createUser(UserRole.DRIVER);
    expect((await call(null, 'GET', '/slots')).status).toBe(401);
    expect((await call(null, 'GET', '/bookings')).status).toBe(401);
    expect((await call(driver, 'GET', '/bookings')).status).toBe(403);
  });
});

it('pages and filters the booking list, newest first', async () => {
  const token = await createUser();
  const slotId = await createSlot(48);
  const ids: string[] = [];
  for (let i = 0; i < 3; i++) {
    ids.push((await book(slotId, [shipment()], token)).body.data.booking.booking_id);
  }
  await call(token, 'POST', `/bookings/${ids[0]}/cancel`, {});

  const page1 = (await call(token, 'GET', '/bookings?limit=2')).body.data;
  expect(page1.bookings.map((b: any) => b.booking_id)).toEqual([ids[2], ids[1]]);
  expect(page1.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });

  const cancelled = (await call(token, 'GET', '/bookings?status=cancelled')).body.data.bookings;
  expect(cancelled.map((b: any) => b.booking_id)).toEqual([ids[0]]);
  expect(Math.abs(Date.parse(cancelled[0].created_at) - Date.now())).toBeLessThan(60_000);
});
