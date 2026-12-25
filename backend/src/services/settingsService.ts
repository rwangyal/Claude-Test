import { QueryResult } from 'pg';
import db from '../database/db';
import { AppError } from '../middleware/errorHandler';

/** The shared pool, or the client of an open transaction. */
export interface Queryable {
  query(text: string, params?: any[]): Promise<QueryResult<any>>;
}

export interface BookingSettings {
  minBookingLeadHours: number;
  maxBookingAdvanceDays: number;
  cancellationNoticeHours: number;
  cancellationFeePercent: number;
  maxShipmentsPerBooking: number;
  multiShipmentDiscountPercent: number;
  taxRatePercent: number;
}

const SETTING_KEYS: Record<keyof BookingSettings, string> = {
  minBookingLeadHours: 'min_booking_lead_hours',
  maxBookingAdvanceDays: 'max_booking_advance_days',
  cancellationNoticeHours: 'cancellation_notice_hours',
  cancellationFeePercent: 'cancellation_fee_percent',
  maxShipmentsPerBooking: 'max_shipments_per_booking',
  multiShipmentDiscountPercent: 'multi_shipment_discount_percent',
  taxRatePercent: 'tax_rate_percent',
};

/**
 * The settings table is the only source for these values. A missing or invalid
 * row stops the request: charging without tax, or cancelling without a fee,
 * would be worse than refusing.
 */
export const getBookingSettings = async (client: Queryable = db): Promise<BookingSettings> => {
  const { rows } = await client.query('SELECT key, value FROM settings WHERE key = ANY($1)', [
    Object.values(SETTING_KEYS),
  ]);
  const values = new Map<string, string>(rows.map((row) => [row.key, row.value]));

  const read = (name: keyof BookingSettings): number => {
    const raw = values.get(SETTING_KEYS[name])?.trim();
    const value = raw ? Number(raw) : NaN;
    if (!Number.isFinite(value) || value < 0) {
      throw new AppError(`Setting ${SETTING_KEYS[name]} is missing or invalid`, 500);
    }
    return value;
  };

  return {
    minBookingLeadHours: read('minBookingLeadHours'),
    maxBookingAdvanceDays: read('maxBookingAdvanceDays'),
    cancellationNoticeHours: read('cancellationNoticeHours'),
    cancellationFeePercent: read('cancellationFeePercent'),
    maxShipmentsPerBooking: read('maxShipmentsPerBooking'),
    multiShipmentDiscountPercent: read('multiShipmentDiscountPercent'),
    taxRatePercent: read('taxRatePercent'),
  };
};
