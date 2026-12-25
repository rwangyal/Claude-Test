import db from '../src/database/db';
import { cancellationTerms } from '../src/services/bookingService';
import { BookingStatus } from '../src/types';
import { call, createSlot, createUser, shipment, slotRow, startApi, stopApi } from './helpers';

let customer: string;

beforeAll(async () => {
  await startApi();
  customer = await createUser();
});
afterAll(stopApi);

const bookSlot = async (hoursAhead: number) => {
  const slotId = await createSlot(hoursAhead);
  const { body } = await call(customer, 'POST', '/bookings', { slot_id: slotId, shipments: [shipment()] });
  return { slotId, booking: body.data.booking };
};
const cancel = (id: string, body = {}) => call(customer, 'POST', `/bookings/${id}/cancel`, body);

describe('terms', () => {
  const settings = { cancellationNoticeHours: 10, cancellationFeePercent: 50 };
  const starts_at = new Date('2026-07-01T20:00:00Z');
  const terms = (now: string, status = BookingStatus.CONFIRMED) =>
    cancellationTerms({ status, total_amount: 92.55, starts_at }, settings, new Date(now));

  it('is free up to exactly the notice period', () => {
    expect(terms('2026-07-01T10:00:00Z')).toMatchObject({ allowed: true, fee: 0 });
  });
  it('costs the fee percentage after that, rounded to the cent', () => {
    expect(terms('2026-07-01T10:00:01Z')).toMatchObject({ allowed: true, fee: 46.28 });
  });
  it('is not possible once pickup starts or the booking has moved on', () => {
    expect(terms('2026-07-01T20:00:00Z').allowed).toBe(false);
    expect(terms('2026-07-01T00:00:00Z', BookingStatus.IN_PROGRESS).allowed).toBe(false);
    expect(terms('2026-07-01T00:00:00Z', BookingStatus.CANCELLED).allowed).toBe(false);
  });
});

it('cancels free of charge with enough notice', async () => {
  const { booking, slotId } = await bookSlot(10.1);
  expect(booking.cancellation).toMatchObject({ allowed: true, fee: 0 });

  const { status, body } = await cancel(booking.booking_id, { reason: 'Flight delayed' });
  expect(status).toBe(200);
  expect(body.data.booking).toMatchObject({
    status: 'cancelled', cancellation_fee: 0, refund_amount: 0, cancellation_reason: 'Flight delayed',
  });
  expect((await slotRow(slotId)).booked_count).toBe(0);
});

it('charges the late fee only once the customer has accepted it', async () => {
  const { booking } = await bookSlot(9.9);
  expect(booking.cancellation).toMatchObject({ allowed: true, fee: 46.27 });

  const refused = await cancel(booking.booking_id);
  expect(refused.status).toBe(409);
  expect(refused.body.error).toContain('$46.27');

  const { body } = await cancel(booking.booking_id, { accepted_fee: 46.27 });
  expect(body.data.booking).toMatchObject({ status: 'cancelled', cancellation_fee: 46.27, refund_amount: 0 });
});

it('records what is due back on a paid booking', async () => {
  const { booking } = await bookSlot(5);
  await db.query(`UPDATE bookings SET payment_status = 'paid' WHERE booking_id = $1`, [booking.booking_id]);
  const { body } = await cancel(booking.booking_id, { accepted_fee: 46.27 });
  expect(body.data.booking).toMatchObject({ cancellation_fee: 46.27, refund_amount: 46.27 });
});

it('releases the space once when cancelled twice at the same time', async () => {
  const { booking, slotId } = await bookSlot(48);
  await call(customer, 'POST', '/bookings', { slot_id: slotId, shipments: [shipment()] });

  const results = await Promise.all([cancel(booking.booking_id), cancel(booking.booking_id)]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  expect((await slotRow(slotId)).booked_count).toBe(1);
});
