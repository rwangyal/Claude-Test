import db from '../src/database/db';
import { calculateQuote, findRule, getPricingRules, PricingRule } from '../src/services/pricingService';
import { BookingSettings, getBookingSettings } from '../src/services/settingsService';

let rules: PricingRule[];
let settings: BookingSettings;

beforeAll(async () => {
  rules = await getPricingRules();
  settings = await getBookingSettings();
});
afterAll(() => db.close());

const quote = (...weights: number[]) =>
  calculateQuote(weights.map((weight) => ({ weight, volume: 1 })), rules, settings);

describe('weight tiers', () => {
  it.each([
    [0.01, 'Small Shipment', 85],
    [100, 'Small Shipment', 85],
    [100.01, 'Medium Shipment', 100],
    [100.5, 'Medium Shipment', 100],
    [101, 'Medium Shipment', 100],
    [500, 'Medium Shipment', 100],
    [500.01, 'Large Shipment', 125],
    [500.99, 'Large Shipment', 125],
    [501, 'Large Shipment', 125],
  ])('%s kg is a %s at $%s', (weight, rule, amount) => {
    expect(quote(weight).lines).toEqual([{ rule, weight, volume: 1, amount }]);
  });

  it('refuses a weight above every tier', () => {
    expect(() => quote(1000000)).toThrow('No price is set up');
  });

  it('prefers the higher priority rule when two match', () => {
    const promo = { ...rules[0], name: 'Promo', min_weight: 0, max_weight: 50, priority: 9 };
    expect(findRule([...rules, promo], { weight: 20, volume: 1 }).name).toBe('Promo');
    expect(findRule([...rules, promo], { weight: 60, volume: 1 }).name).toBe('Small Shipment');
  });
});

describe('totals', () => {
  it('adds tax to a single shipment', () => {
    expect(quote(50)).toMatchObject({
      subtotal: 85,
      discount_amount: 0,
      tax_amount: 7.54,
      total_amount: 92.54,
    });
  });

  it('prices each shipment on its own weight, not the booking total', () => {
    expect(quote(60, 60)).toMatchObject({ subtotal: 170, discount_amount: 0 });
  });

  it('takes the discount off before tax from the third shipment', () => {
    // 85 + 100 + 125 = 310; less 5% = 294.50; tax at 8.875% = 26.136875
    expect(quote(50, 200, 600)).toMatchObject({
      subtotal: 310,
      discount_percent: 5,
      discount_amount: 15.5,
      tax_amount: 26.14,
      total_amount: 320.64,
    });
  });

  it('charges per kilogram and per cubic metre when a rule sets them', () => {
    const rule = { ...rules[0], min_weight: 0, max_weight: null, base_price: 10, per_kg_price: 0.15, per_cubic_meter_price: 2 };
    const result = calculateQuote([{ weight: 33.33, volume: 1.5 }], [rule], settings);
    expect(result.subtotal).toBe(18); // 10 + 4.9995 rounded to 5.00 + 3
  });
});

it('refuses to price when a setting is missing', async () => {
  const client = { query: async () => ({ rows: [] }) as any };
  await expect(getBookingSettings(client)).rejects.toThrow('missing or invalid');
});
