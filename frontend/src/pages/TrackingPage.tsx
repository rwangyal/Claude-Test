import DashboardLayout from '@/layouts/DashboardLayout';
import { Package } from 'lucide-react';

export default function TrackingPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Track Shipment</h1>
          <p className="mt-2 text-gray-600">Real-time tracking information</p>
        </div>

        <div className="card">
          <div className="card-body text-center py-12">
            <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Tracking Interface Coming Soon
            </h3>
            <p className="text-gray-600">
              Real-time GPS tracking, status timeline, and delivery updates
              will be displayed here.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
