import db from '../database/db';
import { BookingSettings, getBookingSettings, Queryable } from './settingsService';

/** Slot dates and times are stored as local wall-clock time at JFK. */
export const OPERATING_TIMEZONE = 'America/New_York';

/** The instant a slot (aliased ts) starts, whatever time zone the server runs in. */
export const SLOT_STARTS_AT = `((ts.date + ts.start_time) AT TIME ZONE '${OPERATING_TIMEZONE}')`;

/**
 * What live bookings use on a slot (aliased ts). Summed from the bookings rather
 * than read from the slot's booked_* columns, which are whole numbers and would
 * lose fractions of a kilogram or cubic metre.
 */
const SLOT_USAGE = `
  SELECT COALESCE(SUM(total_weight), 0) AS weight,
         COALESCE(SUM(total_volume), 0) AS volume,
         COALESCE(SUM(shipment_count), 0)::int AS shipments
  FROM bookings
  WHERE slot_id = ts.slot_id AND status <> 'cancelled'`;

export interface AvailableSlot {
  slot_id: string;
  date: string;
  start_time: string;
  end_time: string;
  starts_at: Date;
  pickup_location: { location_id: string; name: string; code: string | null };
  delivery_location: { location_id: string; name: string; code: string | null };
  remaining_weight: number;
  remaining_volume: number;
  remaining_shipments: number;
  available: boolean;
}

export interface LockedSlot {
  slot_id: string;
  starts_at: Date;
  pickup_location_id: string | null;
  delivery_location_id: string | null;
  open: boolean;
  remaining_weight: number;
  remaining_volume: number;
  remaining_shipments: number;
}

// Two-decimal quantities: strips floating point noise left by a subtraction.
const remaining = (capacity: number | null, used: string | number): number =>
  Math.max(0, Math.round(((capacity ?? 0) - Number(used)) * 100) / 100);

/** Why a start time cannot be booked, or null when it can. */
export const bookingWindowError = (
  startsAt: Date,
  settings: Pick<BookingSettings, 'minBookingLeadHours' | 'maxBookingAdvanceDays'>,
  now: Date = new Date()
): string | null => {
  const hoursAhead = (startsAt.getTime() - now.getTime()) / 3_600_000;
  if (hoursAhead < settings.minBookingLeadHours) {
    return `Bookings close ${settings.minBookingLeadHours} hours before pickup`;
  }
  if (hoursAhead > settings.maxBookingAdvanceDays * 24) {
    return `Bookings open ${settings.maxBookingAdvanceDays} days before pickup`;
  }
  return null;
};

class SlotService {
  /** Slots inside the booking window, full ones included so customers can see them. */
  async listSlots(filter: { from?: string; to?: string }): Promise<AvailableSlot[]> {
    const settings = await getBookingSettings();

    const { rows } = await db.query(
      `SELECT ts.slot_id, to_char(ts.date, 'YYYY-MM-DD') AS date,
              to_char(ts.start_time, 'HH24:MI') AS start_time,
              to_char(ts.end_time, 'HH24:MI') AS end_time,
              ${SLOT_STARTS_AT} AS starts_at,
              ts.capacity_weight, ts.capacity_volume, ts.capacity_shipments,
              used.weight, used.volume, used.shipments,
              p.location_id AS pickup_id, p.name AS pickup_name, p.code AS pickup_code,
              d.location_id AS delivery_id, d.name AS delivery_name, d.code AS delivery_code
       FROM time_slots ts
       JOIN locations p ON p.location_id = ts.pickup_location_id
       JOIN locations d ON d.location_id = ts.delivery_location_id
       CROSS JOIN LATERAL (${SLOT_USAGE}) used
       WHERE ts.active = true AND ts.status <> 'closed'
         AND ${SLOT_STARTS_AT} >= now() + make_interval(secs => $1::float8 * 3600)
         AND ${SLOT_STARTS_AT} <= now() + make_interval(secs => $2::float8 * 86400)
         AND ($3::date IS NULL OR ts.date >= $3::date)
         AND ($4::date IS NULL OR ts.date <= $4::date)
       ORDER BY ts.date, ts.start_time, p.name`,
      [
        settings.minBookingLeadHours,
        settings.maxBookingAdvanceDays,
        filter.from ?? null,
        filter.to ?? null,
      ]
    );

    return rows.map((row) => {
      const remaining_weight = remaining(row.capacity_weight, row.weight);
      const remaining_volume = remaining(row.capacity_volume, row.volume);
      const remaining_shipments = remaining(row.capacity_shipments, row.shipments);

      return {
        slot_id: row.slot_id,
        date: row.date,
        start_time: row.start_time,
        end_time: row.end_time,
        starts_at: row.starts_at,
        pickup_location: { location_id: row.pickup_id, name: row.pickup_name, code: row.pickup_code },
        delivery_location: {
          location_id: row.delivery_id,
          name: row.delivery_name,
          code: row.delivery_code,
        },
        remaining_weight,
        remaining_volume,
        remaining_shipments,
        available: remaining_weight > 0 && remaining_volume > 0 && remaining_shipments > 0,
      };
    });
  }

  /**
   * Locks a slot until the transaction ends and reports what is left on it.
   * Every booking and cancellation goes through this lock, which is what keeps
   * two simultaneous bookings from both taking the last space.
   */
  async lockSlot(client: Queryable, slotId: string): Promise<LockedSlot | null> {
    const slot = await client.query(
      `SELECT ts.*, ${SLOT_STARTS_AT} AS starts_at
       FROM time_slots ts WHERE ts.slot_id = $1 FOR UPDATE`,
      [slotId]
    );
    if (slot.rows.length === 0) return null;

    // This has to be its own statement. A single query would sum the bookings as
    // they stood before it waited for the lock, and miss the one it waited for.
    const usage = await client.query(
      `SELECT used.* FROM time_slots ts CROSS JOIN LATERAL (${SLOT_USAGE}) used WHERE ts.slot_id = $1`,
      [slotId]
    );

    const row = slot.rows[0];
    const used = usage.rows[0];
    return {
      slot_id: row.slot_id,
      starts_at: row.starts_at,
      pickup_location_id: row.pickup_location_id,
      delivery_location_id: row.delivery_location_id,
      open: row.active === true && row.status !== 'closed',
      remaining_weight: remaining(row.capacity_weight, used.weight),
      remaining_volume: remaining(row.capacity_volume, used.volume),
      remaining_shipments: remaining(row.capacity_shipments, used.shipments),
    };
  }

  /** Brings the slot's booked_* columns (and, by trigger, its status) back in line with its bookings. */
  async refreshUsage(client: Queryable, slotId: string): Promise<void> {
    await client.query(
      `UPDATE time_slots ts
       SET booked_weight = CEIL(used.weight),
           booked_volume = CEIL(used.volume),
           booked_count = used.shipments
       FROM (SELECT u.* FROM time_slots ts CROSS JOIN LATERAL (${SLOT_USAGE}) u WHERE ts.slot_id = $1) used
       WHERE ts.slot_id = $1`,
      [slotId]
    );
  }
}

export const slotService = new SlotService();
export default slotService;
