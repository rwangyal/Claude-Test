import DashboardLayout from '@/layouts/DashboardLayout';
import { Calendar } from 'lucide-react';

export default function BookingPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Book a Pickup</h1>
          <p className="mt-2 text-gray-600">Schedule your cargo pickup</p>
        </div>

        <div className="card">
          <div className="card-body text-center py-12">
            <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Booking System Coming Soon
            </h3>
            <p className="text-gray-600">
              The booking interface with time slot selection, multi-shipment support,
              and pricing calculator will be implemented here.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
