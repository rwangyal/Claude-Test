import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { RootState } from '@/store';
import DashboardLayout from '@/layouts/DashboardLayout';
import { Calendar, Package, TrendingUp, Clock } from 'lucide-react';

export default function DashboardPage() {
  const { user } = useSelector((state: RootState) => state.auth);

  const stats = [
    { name: 'Total Bookings', value: '0', icon: Package, color: 'text-blue-600' },
    { name: 'Active Bookings', value: '0', icon: Clock, color: 'text-yellow-600' },
    { name: 'Completed', value: '0', icon: TrendingUp, color: 'text-green-600' },
    { name: 'This Month', value: '0', icon: Calendar, color: 'text-purple-600' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Welcome back, {user?.first_name}!
          </h1>
          <p className="mt-2 text-gray-600">
            Manage your cargo shipments and bookings
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.name} className="card">
                <div className="card-body">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                      <p className="mt-2 text-3xl font-bold text-gray-900">{stat.value}</p>
                    </div>
                    <div className={`${stat.color}`}>
                      <Icon className="h-8 w-8" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
            </div>
            <div className="card-body space-y-3">
              <Link
                to="/book"
                className="block rounded-lg border border-gray-200 p-4 hover:border-primary-500 hover:bg-primary-50 transition-colors"
              >
                <div className="flex items-center">
                  <Calendar className="h-5 w-5 text-primary-600 mr-3" />
                  <div>
                    <h3 className="font-medium text-gray-900">Book a Pickup</h3>
                    <p className="text-sm text-gray-600">Schedule a new cargo pickup</p>
                  </div>
                </div>
              </Link>

              <Link
                to="/bookings"
                className="block rounded-lg border border-gray-200 p-4 hover:border-primary-500 hover:bg-primary-50 transition-colors"
              >
                <div className="flex items-center">
                  <Package className="h-5 w-5 text-primary-600 mr-3" />
                  <div>
                    <h3 className="font-medium text-gray-900">View Bookings</h3>
                    <p className="text-sm text-gray-600">See all your bookings</p>
                  </div>
                </div>
              </Link>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
            </div>
            <div className="card-body">
              <div className="text-center py-8">
                <Package className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600">No recent activity</p>
                <p className="text-sm text-gray-500 mt-1">
                  Your bookings will appear here
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
