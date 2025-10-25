import DashboardLayout from '@/layouts/DashboardLayout';
import { TrendingUp } from 'lucide-react';

export default function OperationsDashboard() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Operations Dashboard</h1>
          <p className="mt-2 text-gray-600">Manage schedules, routes, and analytics</p>
        </div>

        <div className="card">
          <div className="card-body text-center py-12">
            <TrendingUp className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Operations Dashboard Coming Soon
            </h3>
            <p className="text-gray-600">
              Schedule management, route optimization, and analytics will be available here.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
