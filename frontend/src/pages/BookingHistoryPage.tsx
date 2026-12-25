import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import DashboardLayout from '@/layouts/DashboardLayout';
import BookingDialog from '@/components/booking/BookingDialog';
import LoadingSpinner from '@/components/LoadingSpinner';
import { errorMessage, fetchBookings } from '@/services/bookings';
import { Booking, BookingStatus, Pagination } from '@/types';
import { formatDay, formatMoney } from '@/utils/format';

const STATUS_BADGES: Record<BookingStatus, string> = {
  [BookingStatus.PENDING]: 'badge-warning',
  [BookingStatus.CONFIRMED]: 'badge-success',
  [BookingStatus.ASSIGNED]: 'badge-info',
  [BookingStatus.IN_PROGRESS]: 'badge-info',
  [BookingStatus.COMPLETED]: 'badge-gray',
  [BookingStatus.CANCELLED]: 'badge-danger',
};

const statusLabel = (status: BookingStatus) =>
  (status.charAt(0).toUpperCase() + status.slice(1)).replace('_', ' ');

export default function BookingHistoryPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [query, setQuery] = useState({ page: 1, status: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(() => {
    let current = true;
    setLoading(true);
    setError('');
    fetchBookings({ page: query.page, status: query.status || undefined })
      .then((result) => {
        if (!current) return;
        setBookings(result.bookings);
        setPagination(result.pagination);
      })
      .catch((err) => current && setError(errorMessage(err)))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [query]);

  useEffect(load, [load]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Bookings</h1>
            <p className="mt-2 text-gray-600">View and manage your booking history</p>
          </div>
          <div>
            <label htmlFor="status" className="label">
              Status
            </label>
            <select
              id="status"
              className="input"
              value={query.status}
              onChange={(event) => setQuery({ page: 1, status: event.target.value })}
            >
              <option value="">All</option>
              {Object.values(BookingStatus).map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="card">
          {loading ? (
            <div className="card-body">
              <LoadingSpinner className="mx-auto" />
            </div>
          ) : error ? (
            <div className="card-body text-center">
              <p role="alert" className="text-red-700">
                {error}
              </p>
              <button type="button" className="btn-secondary btn-sm mt-4" onClick={load}>
                Try again
              </button>
            </div>
          ) : bookings.length === 0 ? (
            <div className="card-body py-12 text-center">
              <Package className="mx-auto mb-4 h-16 w-16 text-gray-300" />
              <h3 className="mb-2 text-lg font-medium text-gray-900">
                {query.status ? 'No bookings with this status' : 'No bookings yet'}
              </h3>
              {!query.status && (
                <Link to="/book" className="btn-primary btn-md mt-2">
                  Book a pickup
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-gray-50 text-gray-600">
                  <tr>
                    {['Booking', 'Pickup', 'Route', 'Cargo', 'Total', 'Status'].map((heading) => (
                      <th key={heading} scope="col" className="px-4 py-3 font-medium">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {bookings.map((booking) => (
                    <tr key={booking.booking_id}>
                      <td className="whitespace-nowrap px-4 py-3">
                        <button
                          type="button"
                          className="font-medium text-primary-600 hover:text-primary-700"
                          onClick={() => setOpenId(booking.booking_id)}
                        >
                          {booking.booking_number}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {booking.slot_date && formatDay(booking.slot_date)}
                        <br />
                        {booking.slot_start_time}
                      </td>
                      <td className="px-4 py-3">
                        {booking.pickup_location_name}
                        <br />
                        <span className="text-gray-600">to {booking.delivery_location_name}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {booking.shipment_count} {booking.shipment_count === 1 ? 'shipment' : 'shipments'}
                        <br />
                        {booking.total_weight} kg
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{formatMoney(booking.total_amount)}</td>
                      <td className="px-4 py-3">
                        <span className={STATUS_BADGES[booking.status]}>{statusLabel(booking.status)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-3">
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={loading || query.page <= 1}
                onClick={() => setQuery({ ...query, page: query.page - 1 })}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm"
                disabled={loading || query.page >= pagination.totalPages}
                onClick={() => setQuery({ ...query, page: query.page + 1 })}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {openId && (
        <BookingDialog
          bookingId={openId}
          onClose={() => setOpenId(null)}
          onCancelled={() => {
            setOpenId(null);
            // Back to the first page: a filtered page can empty out after a cancellation.
            setQuery({ ...query, page: 1 });
          }}
        />
      )}
    </DashboardLayout>
  );
}
