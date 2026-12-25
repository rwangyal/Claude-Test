import { formatMoney } from '@/utils/format';

interface PriceBreakdownProps {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

export default function PriceBreakdown({ subtotal, discount, tax, total }: PriceBreakdownProps) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-gray-600">Subtotal</dt>
        <dd>{formatMoney(subtotal)}</dd>
      </div>
      {discount > 0 && (
        <div className="flex justify-between text-green-700">
          <dt>Multi-shipment discount</dt>
          <dd>-{formatMoney(discount)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-gray-600">Sales tax</dt>
        <dd>{formatMoney(tax)}</dd>
      </div>
      <div className="flex justify-between border-t pt-2 text-base font-semibold text-gray-900">
        <dt>Total</dt>
        <dd>{formatMoney(total)}</dd>
      </div>
    </dl>
  );
}
