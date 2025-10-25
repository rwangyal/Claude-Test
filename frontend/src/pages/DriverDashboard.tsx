import DashboardLayout from '@/layouts/DashboardLayout';
import { Truck } from 'lucide-react';

export default function DriverDashboard() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Driver Dashboard</h1>
          <p className="mt-2 text-gray-600">View your assigned runs and routes</p>
        </div>

        <div className="card">
          <div className="card-body text-center py-12">
            <Truck className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Driver Interface Coming Soon
            </h3>
            <p className="text-gray-600">
              Your daily assignments, navigation, and ePOD capture will be here.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
