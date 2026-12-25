import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle, Plus, Trash2 } from 'lucide-react';
import DashboardLayout from '@/layouts/DashboardLayout';
import LoadingSpinner from '@/components/LoadingSpinner';
import PriceBreakdown from '@/components/booking/PriceBreakdown';
import SlotPicker from '@/components/booking/SlotPicker';
import { createBooking, errorMessage, fetchQuote, fetchSlots } from '@/services/bookings';
import { Booking, Quote, TimeSlot } from '@/types';
import { formatDay, formatMoney } from '@/utils/format';

const quantity = z
  .number({ invalid_type_error: 'Enter a number' })
  .positive('Must be more than 0')
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Use at most 2 decimals');

const formSchema = z.object({
  shipments: z
    .array(
      z.object({
        awb_number: z.string().trim().max(50),
        pieces: z.number({ invalid_type_error: 'Enter a number' }).int('Whole pieces only').min(1, 'At least 1'),
        weight: quantity,
        volume: quantity,
        commodity_description: z.string().trim().max(500),
        hazmat: z.boolean(),
        temperature_controlled: z.boolean(),
        fragile: z.boolean(),
      })
    )
    .min(1),
  pickup_contact_name: z.string().trim().max(100),
  pickup_contact_phone: z.string().trim().max(20),
  pickup_notes: z.string().trim().max(1000),
  delivery_contact_name: z.string().trim().max(100),
  delivery_contact_phone: z.string().trim().max(20),
  delivery_notes: z.string().trim().max(1000),
});

type FormData = z.infer<typeof formSchema>;

const emptyShipment = {
  awb_number: '',
  pieces: 1,
  weight: NaN, // shown as an empty field
  volume: NaN,
  commodity_description: '',
  hazmat: false,
  temperature_controlled: false,
  fragile: false,
};

const STEPS = ['Time slot', 'Shipments', 'Review'];

const HANDLING = [
  ['hazmat', 'Hazmat'],
  ['temperature_controlled', 'Temperature controlled'],
  ['fragile', 'Fragile'],
] as const;

const CONTACTS = [
  ['pickup', 'Pickup contact (optional)'],
  ['delivery', 'Delivery contact (optional)'],
] as const;

const sum = (values: number[]) =>
  values.reduce((total, value) => total + Math.round(value * 100), 0) / 100;

const FieldError = ({ message }: { message?: string }) =>
  message ? <p className="mt-1 text-sm text-red-600">{message}</p> : null;

export default function BookingPage() {
  const [step, setStep] = useState(0);
  const [slots, setSlots] = useState<TimeSlot[] | null>(null);
  const [slot, setSlot] = useState<TimeSlot | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    getValues,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      shipments: [emptyShipment],
      pickup_contact_name: '',
      pickup_contact_phone: '',
      pickup_notes: '',
      delivery_contact_name: '',
      delivery_contact_phone: '',
      delivery_notes: '',
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'shipments' });

  const loadSlots = useCallback(async () => {
    try {
      const result = await fetchSlots();
      setSlots(result);
      // Keep the choice, with up-to-date space, unless it is no longer bookable.
      setSlot((chosen) => result.find((s) => s.slot_id === chosen?.slot_id && s.available) ?? null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const goTo = (next: number) => {
    setError('');
    setStep(next);
  };

  const review = async (data: FormData) => {
    if (!slot) return goTo(0);
    const weight = sum(data.shipments.map((s) => s.weight));
    const volume = sum(data.shipments.map((s) => s.volume));
    if (
      weight > slot.remaining_weight ||
      volume > slot.remaining_volume ||
      data.shipments.length > slot.remaining_shipments
    ) {
      setError(
        `This does not fit the time slot, which has space for ${slot.remaining_shipments} shipments, ` +
          `${slot.remaining_weight} kg and ${slot.remaining_volume} m³. You entered ` +
          `${data.shipments.length} shipments, ${weight} kg and ${volume} m³.`
      );
      return;
    }

    setBusy(true);
    setError('');
    try {
      setQuote(await fetchQuote(data.shipments));
      setStep(2);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!slot || !quote) return;
    const data = getValues();
    setBusy(true);
    setError('');
    try {
      setBooking(
        await createBooking({ ...data, slot_id: slot.slot_id, expected_total: quote.total_amount })
      );
    } catch (err) {
      setError(errorMessage(err));
      // The price or the space left may have changed, so show both as they are now.
      await Promise.all([
        loadSlots(),
        fetchQuote(data.shipments).then(setQuote).catch(() => undefined),
      ]);
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    reset();
    setBooking(null);
    setSlot(null);
    setQuote(null);
    setSlots(null);
    goTo(0);
    loadSlots();
  };

  if (booking) {
    return (
      <DashboardLayout>
        <div className="card mx-auto max-w-xl">
          <div className="card-body py-10 text-center">
            <CheckCircle className="mx-auto mb-4 h-14 w-14 text-green-600" />
            <h1 className="text-2xl font-bold text-gray-900">Booking confirmed</h1>
            <p className="mt-2 text-lg font-medium">{booking.booking_number}</p>
            <p className="mt-4 text-gray-600">
              {booking.slot_date && formatDay(booking.slot_date)}, {booking.slot_start_time} to{' '}
              {booking.slot_end_time}
              <br />
              {booking.pickup_location_name}
              <br />
              to {booking.delivery_location_name}
            </p>
            <p className="mt-4 font-semibold">{formatMoney(booking.total_amount)}</p>
            <div className="mt-6 flex justify-center gap-3">
              <button type="button" className="btn-secondary btn-md" onClick={startOver}>
                Book another
              </button>
              <Link to="/bookings" className="btn-primary btn-md">
                View my bookings
              </Link>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Book a Pickup</h1>
          <p className="mt-2 text-gray-600">All times are JFK local time</p>
        </div>

        <ol className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {STEPS.map((name, index) => (
            <li
              key={name}
              aria-current={index === step ? 'step' : undefined}
              className={index === step ? 'font-semibold text-primary-600' : 'text-gray-500'}
            >
              {index + 1}. {name}
            </li>
          ))}
        </ol>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        {step === 0 && (
          <div className="card">
            <div className="card-body">
              {slots === null ? (
                error ? (
                  <button
                    type="button"
                    className="btn-secondary btn-md"
                    onClick={() => {
                      setError('');
                      loadSlots();
                    }}
                  >
                    Try again
                  </button>
                ) : (
                  <LoadingSpinner className="mx-auto" />
                )
              ) : slots.length === 0 ? (
                <p className="py-8 text-center text-gray-600">No time slots are open for booking right now.</p>
              ) : (
                <>
                  <SlotPicker slots={slots} selected={slot} onSelect={setSlot} />
                  <div className="mt-6 flex justify-end">
                    <button
                      type="button"
                      className="btn-primary btn-md"
                      disabled={!slot}
                      onClick={() => goTo(1)}
                    >
                      Continue
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {step === 1 && slot && (
          <form onSubmit={handleSubmit(review)} className="space-y-6" noValidate>
            {fields.map((field, index) => {
              const id = (name: string) => `shipment-${index}-${name}`;
              const fieldErrors = errors.shipments?.[index];
              return (
                <fieldset key={field.id} className="card card-body">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900">Shipment {index + 1}</h2>
                    {fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        aria-label={`Remove shipment ${index + 1}`}
                        className="text-gray-500 hover:text-red-600"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label htmlFor={id('awb')} className="label">
                        AWB number (optional)
                      </label>
                      <input id={id('awb')} className="input" {...register(`shipments.${index}.awb_number`)} />
                      <FieldError message={fieldErrors?.awb_number?.message} />
                    </div>
                    <div>
                      <label htmlFor={id('pieces')} className="label">
                        Pieces
                      </label>
                      <input
                        id={id('pieces')}
                        type="number"
                        min={1}
                        className="input"
                        {...register(`shipments.${index}.pieces`, { valueAsNumber: true })}
                      />
                      <FieldError message={fieldErrors?.pieces?.message} />
                    </div>
                    <div>
                      <label htmlFor={id('weight')} className="label">
                        Weight (kg)
                      </label>
                      <input
                        id={id('weight')}
                        type="number"
                        step="0.01"
                        className="input"
                        {...register(`shipments.${index}.weight`, { valueAsNumber: true })}
                      />
                      <FieldError message={fieldErrors?.weight?.message} />
                    </div>
                    <div>
                      <label htmlFor={id('volume')} className="label">
                        Volume (m³)
                      </label>
                      <input
                        id={id('volume')}
                        type="number"
                        step="0.01"
                        className="input"
                        {...register(`shipments.${index}.volume`, { valueAsNumber: true })}
                      />
                      <FieldError message={fieldErrors?.volume?.message} />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-4">
                      <label htmlFor={id('commodity')} className="label">
                        Commodity (optional)
                      </label>
                      <input
                        id={id('commodity')}
                        className="input"
                        {...register(`shipments.${index}.commodity_description`)}
                      />
                      <FieldError message={fieldErrors?.commodity_description?.message} />
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-6 text-sm">
                    {HANDLING.map(([name, label]) => (
                      <label key={name} className="flex items-center gap-2">
                        <input type="checkbox" {...register(`shipments.${index}.${name}`)} />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}

            <button
              type="button"
              className="btn-secondary btn-md"
              disabled={fields.length >= slot.remaining_shipments}
              onClick={() => append(emptyShipment)}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add shipment
            </button>

            <div className="grid gap-6 lg:grid-cols-2">
              {CONTACTS.map(([side, title]) => (
                <fieldset key={side} className="card card-body space-y-4">
                  <h2 className="font-semibold text-gray-900">{title}</h2>
                  <div>
                    <label htmlFor={`${side}-name`} className="label">
                      Name
                    </label>
                    <input id={`${side}-name`} className="input" {...register(`${side}_contact_name`)} />
                    <FieldError message={errors[`${side}_contact_name`]?.message} />
                  </div>
                  <div>
                    <label htmlFor={`${side}-phone`} className="label">
                      Phone
                    </label>
                    <input
                      id={`${side}-phone`}
                      type="tel"
                      className="input"
                      {...register(`${side}_contact_phone`)}
                    />
                    <FieldError message={errors[`${side}_contact_phone`]?.message} />
                  </div>
                  <div>
                    <label htmlFor={`${side}-notes`} className="label">
                      Notes
                    </label>
                    <textarea
                      id={`${side}-notes`}
                      rows={2}
                      className="input"
                      {...register(`${side}_notes`)}
                    />
                    <FieldError message={errors[`${side}_notes`]?.message} />
                  </div>
                </fieldset>
              ))}
            </div>

            <div className="flex justify-between">
              <button type="button" className="btn-secondary btn-md" onClick={() => goTo(0)}>
                Back
              </button>
              <button type="submit" className="btn-primary btn-md" disabled={busy}>
                {busy ? 'Getting your price...' : 'Review booking'}
              </button>
            </div>
          </form>
        )}

        {step === 2 && quote && (
          <div className="card">
            <div className="card-body space-y-6">
              {slot ? (
                <div>
                  <h2 className="font-semibold text-gray-900">
                    {formatDay(slot.date)}, {slot.start_time} to {slot.end_time}
                  </h2>
                  <p className="text-gray-600">
                    {slot.pickup_location.name} to {slot.delivery_location.name}
                  </p>
                </div>
              ) : (
                <p className="text-gray-600">
                  This time slot can no longer be booked. Go back and choose another one.
                </p>
              )}

              <ul className="divide-y rounded-lg border text-sm">
                {quote.lines.map((line, index) => (
                  <li key={index} className="flex justify-between p-3">
                    <span>
                      Shipment {index + 1}: {line.weight} kg, {line.volume} m³
                      <span className="block text-gray-600">{line.rule}</span>
                    </span>
                    <span>{formatMoney(line.amount)}</span>
                  </li>
                ))}
              </ul>

              <PriceBreakdown
                subtotal={quote.subtotal}
                discount={quote.discount_amount}
                tax={quote.tax_amount}
                total={quote.total_amount}
              />

              <div className="flex justify-between">
                <button
                  type="button"
                  className="btn-secondary btn-md"
                  disabled={busy}
                  onClick={() => goTo(slot ? 1 : 0)}
                >
                  Back
                </button>
                <button type="button" className="btn-primary btn-md" disabled={busy || !slot} onClick={confirm}>
                  {busy ? 'Booking...' : 'Confirm booking'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
