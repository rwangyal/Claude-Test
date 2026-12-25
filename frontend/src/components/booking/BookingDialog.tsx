import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Booking } from '@/types';
import { cancelBooking, errorMessage, fetchBooking } from '@/services/bookings';
import { formatDay, formatInstant, formatMoney } from '@/utils/format';
import LoadingSpinner from '@/components/LoadingSpinner';
import Dialog from './Dialog';
import PriceBreakdown from './PriceBreakdown';

interface BookingDialogProps {
  bookingId: string;
  onClose: () => void;
  onCancelled: () => void;
}

const contact = (...parts: (string | null)[]) => parts.filter(Boolean).join(', ') || 'No contact given';

export default function BookingDialog({ bookingId, onClose, onCancelled }: BookingDialogProps) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    fetchBooking(bookingId)
      .then((result) => current && setBooking(result))
      .catch((err) => current && setError(errorMessage(err)));
    return () => {
      current = false;
    };
  }, [bookingId]);

  const handleCancel = async () => {
    if (!booking) return;
    setBusy(true);
    setError('');
    try {
      await cancelBooking(bookingId, { reason, accepted_fee: booking.cancellation.fee });
      toast.success(`${booking.booking_number} is cancelled`);
      onCancelled();
    } catch (err) {
      setError(errorMessage(err));
      // The fee or status may have moved on since this dialog opened.
      fetchBooking(bookingId).then(setBooking).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const flags = (shipment: NonNullable<Booking['shipments']>[number]) =>
    [
      shipment.hazmat && 'Hazmat',
      shipment.temperature_controlled && 'Temperature controlled',
      shipment.fragile && 'Fragile',
    ].filter(Boolean);

  return (
    <Dialog title={booking ? `Booking ${booking.booking_number}` : 'Booking'} onClose={onClose}>
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {!booking && !error && <LoadingSpinner className="mx-auto" />}

      {booking && (
        <div className="space-y-6 text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="font-medium text-gray-900">Pickup</h3>
              <p>{booking.pickup_location_name}</p>
              {booking.slot_date && (
                <p>
                  {formatDay(booking.slot_date)}, {booking.slot_start_time} to {booking.slot_end_time}
                </p>
              )}
              <p className="text-gray-600">
                {contact(booking.pickup_contact_name, booking.pickup_contact_phone)}
              </p>
              {booking.pickup_notes && <p className="text-gray-600">{booking.pickup_notes}</p>}
            </div>
            <div>
              <h3 className="font-medium text-gray-900">Delivery</h3>
              <p>{booking.delivery_location_name}</p>
              <p className="text-gray-600">
                {contact(booking.delivery_contact_name, booking.delivery_contact_phone)}
              </p>
              {booking.delivery_notes && <p className="text-gray-600">{booking.delivery_notes}</p>}
            </div>
          </div>

          <div>
            <h3 className="font-medium text-gray-900">Shipments</h3>
            <ul className="mt-2 divide-y rounded-lg border">
              {booking.shipments?.map((shipment) => (
                <li key={shipment.shipment_id} className="p-3">
                  <p className="font-medium">{shipment.awb_number || 'No AWB number'}</p>
                  <p className="text-gray-600">
                    {[
                      `${shipment.pieces} pcs`,
                      `${shipment.weight} kg`,
                      `${shipment.volume} m³`,
                      shipment.commodity_description,
                      ...flags(shipment),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <PriceBreakdown
            subtotal={booking.subtotal}
            discount={booking.discount_amount}
            tax={booking.tax_amount}
            total={booking.total_amount}
          />

          {booking.cancelled_at && (
            <p className="rounded-lg bg-gray-50 p-3 text-gray-700">
              Cancelled {formatInstant(booking.cancelled_at)}. Cancellation fee:{' '}
              {formatMoney(booking.cancellation_fee)}.
              {booking.cancellation_reason && ` Reason: ${booking.cancellation_reason}`}
            </p>
          )}

          {booking.cancellation.allowed && !confirming && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="text-gray-600">
                {booking.cancellation.fee > 0
                  ? `Cancelling now costs ${formatMoney(booking.cancellation.fee)}.`
                  : `Free to cancel until ${formatInstant(booking.cancellation.free_until!)}.`}
              </p>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setConfirming(true)}>
                Cancel booking
              </button>
            </div>
          )}

          {booking.cancellation.allowed && confirming && (
            <div className="space-y-3 border-t pt-4">
              <p className="font-medium text-gray-900">
                {booking.cancellation.fee > 0
                  ? `Cancel this booking and accept a fee of ${formatMoney(booking.cancellation.fee)}?`
                  : 'Cancel this booking? There is no fee.'}
              </p>
              <div>
                <label htmlFor="cancel-reason" className="label">
                  Reason (optional)
                </label>
                <input
                  id="cancel-reason"
                  className="input"
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                >
                  Keep booking
                </button>
                <button type="button" className="btn-danger btn-sm" disabled={busy} onClick={handleCancel}>
                  {busy ? 'Cancelling...' : 'Yes, cancel it'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
