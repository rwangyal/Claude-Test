import DashboardLayout from '@/layouts/DashboardLayout';
import { Package } from 'lucide-react';

export default function BookingHistoryPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Bookings</h1>
          <p className="mt-2 text-gray-600">View and manage your booking history</p>
        </div>

        <div className="card">
          <div className="card-body text-center py-12">
            <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No Bookings Yet
            </h3>
            <p className="text-gray-600">
              Your booking history will appear here once you make your first booking.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
