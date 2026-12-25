import db from '../database/db';
import { AppError } from '../middleware/errorHandler';
import { BookingSettings, Queryable } from './settingsService';

export interface PricingRule {
  name: string;
  min_weight: number | null;
  max_weight: number | null;
  min_volume: number | null;
  max_volume: number | null;
  base_price: number;
  per_kg_price: number;
  per_cubic_meter_price: number;
  multi_shipment_discount_percent: number;
  priority: number;
}

export interface PricedCargo {
  weight: number;
  volume: number;
}

export interface Quote {
  lines: { rule: string; weight: number; volume: number; amount: number }[];
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  tax_rate_percent: number;
  tax_amount: number;
  total_amount: number;
}

/** "Discount for 3+ shipments", per the multi_shipment_discount_percent setting. */
export const MULTI_SHIPMENT_DISCOUNT_THRESHOLD = 3;

// Money is worked out in whole cents so that no floating point error reaches a stored amount.
const toCents = (amount: number): number => Math.round(amount * 100);
const fromCents = (cents: number): number => cents / 100;
export const percentOfCents = (cents: number, percent: number): number =>
  Math.round((cents * Math.round(percent * 1000)) / 100000);

export const percentOf = (amount: number, percent: number): number =>
  fromCents(percentOfCents(toCents(amount), percent));

/**
 * Finds the tier for one shipment.
 *
 * The seeded tiers are 0-100, 101-500 and 501+ kg, so a weight such as 100.5 kg
 * matches none of them. Each upper limit is treated as inclusive: anything above
 * it belongs to the next tier up.
 */
export const findRule = (rules: PricingRule[], { weight, volume }: PricedCargo): PricingRule => {
  const candidates = rules.filter(
    (rule) =>
      volume >= (rule.min_volume ?? 0) &&
      volume <= (rule.max_volume ?? Infinity) &&
      weight <= (rule.max_weight ?? Infinity)
  );

  const matches = candidates.filter((rule) => weight >= (rule.min_weight ?? 0));
  if (matches.length > 0) {
    return matches.reduce((best, rule) => (rule.priority > best.priority ? rule : best));
  }

  if (candidates.length > 0) {
    return candidates.reduce((best, rule) =>
      (rule.min_weight ?? 0) < (best.min_weight ?? 0) ? rule : best
    );
  }

  throw new AppError(`No price is set up for a shipment of ${weight} kg and ${volume} m³`, 422);
};

/**
 * Prices a booking. The tier applies to each shipment, not to the booking's
 * total weight; the multi-shipment discount and tax then apply to the sum.
 */
export const calculateQuote = (
  shipments: PricedCargo[],
  rules: PricingRule[],
  settings: Pick<BookingSettings, 'multiShipmentDiscountPercent' | 'taxRatePercent'>
): Quote => {
  const discounted = shipments.length >= MULTI_SHIPMENT_DISCOUNT_THRESHOLD;
  let subtotal = 0;
  let discount = 0;

  const lines = shipments.map((shipment) => {
    const rule = findRule(rules, shipment);
    const amount =
      toCents(rule.base_price) +
      Math.round(toCents(rule.per_kg_price) * shipment.weight) +
      Math.round(toCents(rule.per_cubic_meter_price) * shipment.volume);

    subtotal += amount;
    if (discounted) {
      // A discount set on the tier itself replaces the general one.
      discount += amount * (rule.multi_shipment_discount_percent || settings.multiShipmentDiscountPercent);
    }

    return {
      rule: rule.name,
      weight: shipment.weight,
      volume: shipment.volume,
      amount: fromCents(amount),
    };
  });

  const discountAmount = Math.round(Math.round(discount * 1000) / 100000);
  const taxable = subtotal - discountAmount;
  const tax = percentOfCents(taxable, settings.taxRatePercent);

  return {
    lines,
    subtotal: fromCents(subtotal),
    discount_percent: subtotal > 0 ? Math.round((discount / subtotal) * 100) / 100 : 0,
    discount_amount: fromCents(discountAmount),
    tax_rate_percent: settings.taxRatePercent,
    tax_amount: fromCents(tax),
    total_amount: fromCents(taxable + tax),
  };
};

const toNumberOrNull = (value: string | null): number | null =>
  value === null ? null : Number(value);

export const getPricingRules = async (client: Queryable = db): Promise<PricingRule[]> => {
  const { rows } = await client.query('SELECT * FROM pricing_rules WHERE active = true');

  return rows.map((row) => ({
    name: row.name,
    min_weight: toNumberOrNull(row.min_weight),
    max_weight: toNumberOrNull(row.max_weight),
    min_volume: toNumberOrNull(row.min_volume),
    max_volume: toNumberOrNull(row.max_volume),
    base_price: Number(row.base_price),
    per_kg_price: Number(row.per_kg_price ?? 0),
    per_cubic_meter_price: Number(row.per_cubic_meter_price ?? 0),
    multi_shipment_discount_percent: Number(row.multi_shipment_discount_percent ?? 0),
    priority: row.priority ?? 0,
  }));
};
