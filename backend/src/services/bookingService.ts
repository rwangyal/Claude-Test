import db from '../database/db';
import { AppError, ForbiddenError, NotFoundError } from '../middleware/errorHandler';
import { BookingStatus, PaginatedResponse } from '../types';
import { calculateQuote, getPricingRules, percentOf, Quote } from './pricingService';
import { BookingSettings, getBookingSettings, Queryable } from './settingsService';
import slotService, { bookingWindowError, SLOT_STARTS_AT } from './slotService';

export interface ShipmentInput {
  awb_number?: string;
  pieces: number;
  weight: number;
  volume: number;
  commodity_description?: string;
  special_instructions?: string;
  hazmat: boolean;
  temperature_controlled: boolean;
  fragile: boolean;
}

export interface CreateBookingInput {
  slot_id: string;
  shipments: ShipmentInput[];
  pickup_contact_name?: string;
  pickup_contact_phone?: string;
  pickup_notes?: string;
  delivery_contact_name?: string;
  delivery_contact_phone?: string;
  delivery_notes?: string;
  /** The total the customer was shown. The booking is refused if the price has changed since. */
  expected_total?: number;
}

export interface CancelBookingInput {
  reason?: string;
  /** The fee the customer was shown. The cancellation is refused if a higher one now applies. */
  accepted_fee: number;
}

export interface CancellationTerms {
  allowed: boolean;
  fee: number;
  free_until: Date | null;
}

const CANCELLABLE = [BookingStatus.PENDING, BookingStatus.CONFIRMED];

const hundredths = (value: number): number => Math.round(value * 100);
const sum = (values: number[]): number =>
  values.reduce((total, value) => total + hundredths(value), 0) / 100;

/** What cancelling costs right now. Exactly the notice period still counts as enough notice. */
export const cancellationTerms = (
  booking: { status: BookingStatus; total_amount: number; starts_at: Date | null },
  settings: Pick<BookingSettings, 'cancellationNoticeHours' | 'cancellationFeePercent'>,
  now: Date = new Date()
): CancellationTerms => {
  if (!CANCELLABLE.includes(booking.status) || !booking.starts_at || now >= booking.starts_at) {
    return { allowed: false, fee: 0, free_until: null };
  }

  const freeUntil = new Date(
    booking.starts_at.getTime() - settings.cancellationNoticeHours * 3_600_000
  );
  return {
    allowed: true,
    fee: now <= freeUntil ? 0 : percentOf(booking.total_amount, settings.cancellationFeePercent),
    free_until: freeUntil,
  };
};

// The schema's timestamps carry no time zone and are written in the session's, so
// they are read back in it too. The driver would otherwise assume the server's own.
const instant = (column: string): string =>
  `(${column} AT TIME ZONE current_setting('TimeZone')) AS ${column.split('.')[1]}`;

const SELECT_BOOKING = `
  SELECT b.booking_id, b.booking_number, b.status, b.slot_id,
         b.total_weight, b.total_volume, b.shipment_count,
         b.subtotal, b.discount_amount, b.tax_amount, b.total_amount, b.payment_status,
         b.pickup_contact_name, b.pickup_contact_phone, b.pickup_notes,
         b.delivery_contact_name, b.delivery_contact_phone, b.delivery_notes,
         b.cancellation_reason, b.cancellation_fee, b.refund_amount,
         ${instant('b.created_at')}, ${instant('b.cancelled_at')},
         to_char(ts.date, 'YYYY-MM-DD') AS slot_date,
         to_char(ts.start_time, 'HH24:MI') AS slot_start_time,
         to_char(ts.end_time, 'HH24:MI') AS slot_end_time,
         ${SLOT_STARTS_AT} AS starts_at,
         p.name AS pickup_location_name, d.name AS delivery_location_name
  FROM bookings b
  LEFT JOIN time_slots ts ON ts.slot_id = b.slot_id
  JOIN locations p ON p.location_id = b.pickup_location_id
  JOIN locations d ON d.location_id = b.delivery_location_id`;

const DECIMAL_COLUMNS = [
  'total_weight',
  'total_volume',
  'subtotal',
  'discount_amount',
  'tax_amount',
  'total_amount',
  'cancellation_fee',
  'refund_amount',
];

// The driver returns DECIMAL columns as strings.
const withNumbers = (row: any, columns: string[]): any => {
  const result = { ...row };
  for (const column of columns) {
    if (result[column] !== null) result[column] = Number(result[column]);
  }
  return result;
};

const toBooking = (row: any, settings: BookingSettings) => {
  const booking = withNumbers(row, DECIMAL_COLUMNS);
  return { ...booking, cancellation: cancellationTerms(booking, settings) };
};

class BookingService {
  async quote(shipments: ShipmentInput[], client: Queryable = db): Promise<Quote> {
    const settings = await getBookingSettings(client);
    this.checkShipmentCount(shipments, settings);
    return calculateQuote(shipments, await getPricingRules(client), settings);
  }

  async createBooking(userId: string, input: CreateBookingInput): Promise<any> {
    const bookingId = await db.transaction(async (client) => {
      const user = await client.query(
        `SELECT company_id FROM users WHERE user_id = $1 AND status = 'active'`,
        [userId]
      );
      if (user.rows.length === 0) throw new ForbiddenError('Account is not active');

      const settings = await getBookingSettings(client);
      const quote = await this.quote(input.shipments, client);

      if (
        input.expected_total !== undefined &&
        hundredths(input.expected_total) !== hundredths(quote.total_amount)
      ) {
        throw new AppError('The price has changed. Please review the new price and try again', 409);
      }

      const slot = await slotService.lockSlot(client, input.slot_id);
      if (!slot) throw new NotFoundError('Time slot');
      if (!slot.open || !slot.pickup_location_id || !slot.delivery_location_id) {
        throw new AppError('This time slot is not open for booking', 409);
      }

      const windowError = bookingWindowError(slot.starts_at, settings);
      if (windowError) throw new AppError(windowError, 409);

      const totalWeight = sum(input.shipments.map((shipment) => shipment.weight));
      const totalVolume = sum(input.shipments.map((shipment) => shipment.volume));

      if (
        input.shipments.length > slot.remaining_shipments ||
        totalWeight > slot.remaining_weight ||
        totalVolume > slot.remaining_volume
      ) {
        throw new AppError(
          'Not enough space left on this time slot: ' +
            `${slot.remaining_shipments} shipments, ${slot.remaining_weight} kg and ` +
            `${slot.remaining_volume} m³ remain`,
          409
        );
      }

      // The slot's space is held from here on, so the booking is confirmed at once.
      // booking_number is filled in by a trigger.
      const booking = await client.query(
        `INSERT INTO bookings (
           user_id, company_id, slot_id, status, confirmed_at,
           pickup_location_id, pickup_contact_name, pickup_contact_phone, pickup_notes,
           delivery_location_id, delivery_contact_name, delivery_contact_phone, delivery_notes,
           total_weight, total_volume, shipment_count,
           subtotal, discount_amount, tax_amount, total_amount
         ) VALUES ($1, $2, $3, 'confirmed', CURRENT_TIMESTAMP,
                   $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
         RETURNING booking_id`,
        [
          userId,
          user.rows[0].company_id,
          slot.slot_id,
          slot.pickup_location_id,
          input.pickup_contact_name,
          input.pickup_contact_phone,
          input.pickup_notes,
          slot.delivery_location_id,
          input.delivery_contact_name,
          input.delivery_contact_phone,
          input.delivery_notes,
          totalWeight,
          totalVolume,
          input.shipments.length,
          quote.subtotal,
          quote.discount_amount,
          quote.tax_amount,
          quote.total_amount,
        ]
      );
      const id: string = booking.rows[0].booking_id;

      for (const shipment of input.shipments) {
        await client.query(
          `INSERT INTO shipments (
             booking_id, awb_number, pieces, weight, volume, commodity_description,
             special_instructions, hazmat, temperature_controlled, fragile
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            id,
            shipment.awb_number,
            shipment.pieces,
            shipment.weight,
            shipment.volume,
            shipment.commodity_description,
            shipment.special_instructions,
            shipment.hazmat,
            shipment.temperature_controlled,
            shipment.fragile,
          ]
        );
      }

      await slotService.refreshUsage(client, slot.slot_id);
      return id;
    });

    return this.getBooking(userId, bookingId);
  }

  async listBookings(
    userId: string,
    filter: { page: number; limit: number; status?: BookingStatus }
  ): Promise<PaginatedResponse<any>> {
    const settings = await getBookingSettings();
    const where = `WHERE b.user_id = $1 AND ($2::booking_status IS NULL OR b.status = $2::booking_status)`;
    const params = [userId, filter.status ?? null];

    const count = await db.query(`SELECT COUNT(*)::int AS total FROM bookings b ${where}`, params);
    const { rows } = await db.query(
      `${SELECT_BOOKING} ${where} ORDER BY b.created_at DESC, b.booking_id LIMIT $3 OFFSET $4`,
      [...params, filter.limit, (filter.page - 1) * filter.limit]
    );
    const total: number = count.rows[0].total;

    return {
      data: rows.map((row) => toBooking(row, settings)),
      pagination: {
        page: filter.page,
        limit: filter.limit,
        total,
        totalPages: Math.ceil(total / filter.limit),
      },
    };
  }

  /** Someone else's booking is reported as not found, so its existence is not revealed. */
  async getBooking(userId: string, bookingId: string): Promise<any> {
    const settings = await getBookingSettings();
    const { rows } = await db.query(
      `${SELECT_BOOKING} WHERE b.booking_id = $1 AND b.user_id = $2`,
      [bookingId, userId]
    );
    if (rows.length === 0) throw new NotFoundError('Booking');

    const shipments = await db.query(
      `SELECT shipment_id, awb_number, pieces, weight, volume, commodity_description,
              special_instructions, hazmat, temperature_controlled, fragile
       FROM shipments WHERE booking_id = $1 ORDER BY weight DESC, shipment_id`,
      [bookingId]
    );

    return {
      ...toBooking(rows[0], settings),
      shipments: shipments.rows.map((row) => withNumbers(row, ['weight', 'volume'])),
    };
  }

  async cancelBooking(userId: string, bookingId: string, input: CancelBookingInput): Promise<any> {
    await db.transaction(async (client) => {
      const settings = await getBookingSettings(client);
      const { rows } = await client.query(
        `SELECT b.status, b.slot_id, b.total_amount, b.payment_status, ${SLOT_STARTS_AT} AS starts_at
         FROM bookings b LEFT JOIN time_slots ts ON ts.slot_id = b.slot_id
         WHERE b.booking_id = $1 AND b.user_id = $2
         FOR UPDATE OF b`,
        [bookingId, userId]
      );
      if (rows.length === 0) throw new NotFoundError('Booking');

      const booking = withNumbers(rows[0], ['total_amount']);
      const terms = cancellationTerms(booking, settings);
      if (!terms.allowed) {
        throw new AppError(
          booking.status === BookingStatus.CANCELLED
            ? 'This booking is already cancelled'
            : 'This booking can no longer be cancelled',
          409
        );
      }
      if (hundredths(terms.fee) > hundredths(input.accepted_fee)) {
        throw new AppError(
          `A cancellation fee of $${terms.fee.toFixed(2)} now applies. Please confirm it to cancel`,
          409
        );
      }

      const refund = booking.payment_status === 'paid' ? sum([booking.total_amount, -terms.fee]) : 0;

      await slotService.lockSlot(client, booking.slot_id);
      await client.query(
        `UPDATE bookings
         SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP,
             cancellation_reason = $2, cancellation_fee = $3, refund_amount = $4
         WHERE booking_id = $1`,
        [bookingId, input.reason, terms.fee, refund]
      );
      await slotService.refreshUsage(client, booking.slot_id);
    });

    return this.getBooking(userId, bookingId);
  }

  private checkShipmentCount(shipments: ShipmentInput[], settings: BookingSettings): void {
    if (shipments.length > settings.maxShipmentsPerBooking) {
      throw new AppError(
        `A booking can hold at most ${settings.maxShipmentsPerBooking} shipments`,
        400
      );
    }
  }
}

export const bookingService = new BookingService();
export default bookingService;
