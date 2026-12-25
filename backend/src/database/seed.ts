import db from './db';
import config from '../config';
import logger from '../utils/logger';
import { OPERATING_TIMEZONE } from '../services/slotService';

const START_HOURS = [6, 8, 10, 12, 14, 16, 18];
const SLOT_HOURS = 2;

/**
 * Creates CSF to CES shuttle slots for local use, starting today at JFK. Slots
 * that already exist are left alone, so it is safe to run again.
 */
export const seedTimeSlots = async (days: number): Promise<number> => {
  const result = await db.query(
    `INSERT INTO time_slots (
       date, start_time, end_time, pickup_location_id, delivery_location_id,
       capacity_weight, capacity_volume
     )
     SELECT (now() AT TIME ZONE $1)::date + day, make_time(hour, 0, 0), make_time(hour + $4, 0, 0),
            csf.location_id, ces.location_id,
            (SELECT value::int FROM settings WHERE key = 'default_van_capacity_weight'),
            (SELECT value::int FROM settings WHERE key = 'default_van_capacity_volume')
     FROM generate_series(0, $2::int - 1) AS day
     CROSS JOIN unnest($3::int[]) AS hour
     CROSS JOIN (SELECT location_id FROM locations WHERE type = 'csf' AND active) csf
     CROSS JOIN (SELECT location_id FROM locations WHERE code = 'JFK-CES-MAIN' AND active) ces
     ON CONFLICT DO NOTHING`,
    [OPERATING_TIMEZONE, days, START_HOURS, SLOT_HOURS]
  );
  return result.rowCount ?? 0;
};

const main = async (): Promise<void> => {
  if (config.env === 'production') {
    throw new Error('Sample time slots are for local use and cannot be created in production');
  }

  const days = Number(process.argv[2] ?? 14);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw new Error('Usage: npm run db:seed -- [days, 1 to 90]');
  }

  const created = await seedTimeSlots(days);
  logger.info(`Created ${created} time slots over the next ${days} days`);
};

if (require.main === module) {
  main()
    .catch((error) => {
      logger.error(`Seeding failed: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(() => db.close());
}
