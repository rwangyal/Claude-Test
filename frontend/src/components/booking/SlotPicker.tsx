import { useState } from 'react';
import { TimeSlot } from '@/types';
import { cn } from '@/utils/cn';
import { formatDay } from '@/utils/format';

interface SlotPickerProps {
  slots: TimeSlot[];
  selected: TimeSlot | null;
  onSelect: (slot: TimeSlot) => void;
}

export default function SlotPicker({ slots, selected, onSelect }: SlotPickerProps) {
  const days = [...new Set(slots.map((slot) => slot.date))];
  const [chosenDay, setChosenDay] = useState(selected?.date);
  const day = chosenDay && days.includes(chosenDay) ? chosenDay : days[0];

  const daySlots = slots.filter((slot) => slot.date === day);
  const pickups = [...new Map(daySlots.map((s) => [s.pickup_location.location_id, s.pickup_location])).values()];

  return (
    <div className="space-y-6">
      <div className="flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Pickup date">
        {days.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === day}
            onClick={() => setChosenDay(option)}
            className={cn(
              'flex min-w-[4.5rem] flex-col items-center rounded-lg border px-3 py-2 text-sm transition-colors',
              option === day
                ? 'border-primary-600 bg-primary-600 text-white'
                : 'border-gray-200 bg-white text-gray-700 hover:border-primary-500'
            )}
          >
            <span>{formatDay(option, 'EEE')}</span>
            <span className="text-lg font-semibold">{formatDay(option, 'd')}</span>
            <span>{formatDay(option, 'MMM')}</span>
          </button>
        ))}
      </div>

      {pickups.map((pickup) => (
        <section key={pickup.location_id}>
          <h3 className="mb-3 font-medium text-gray-900">{pickup.name}</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {daySlots
              .filter((slot) => slot.pickup_location.location_id === pickup.location_id)
              .map((slot) => (
                <button
                  key={slot.slot_id}
                  type="button"
                  disabled={!slot.available}
                  aria-pressed={slot.slot_id === selected?.slot_id}
                  onClick={() => onSelect(slot)}
                  className={cn(
                    'rounded-lg border p-4 text-left transition-colors',
                    slot.slot_id === selected?.slot_id
                      ? 'border-primary-600 bg-primary-50 ring-1 ring-primary-600'
                      : 'border-gray-200 bg-white hover:border-primary-500',
                    'disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-500'
                  )}
                >
                  <span className="block font-semibold">
                    {slot.start_time} to {slot.end_time}
                  </span>
                  <span className="mt-1 block text-sm text-gray-600">To {slot.delivery_location.name}</span>
                  <span className="mt-2 block text-sm text-gray-600">
                    {slot.available
                      ? `Space for ${slot.remaining_shipments} shipments, ${slot.remaining_weight} kg, ${slot.remaining_volume} m³`
                      : 'Full'}
                  </span>
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
