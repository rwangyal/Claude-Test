import { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/store';
import { logout } from '@/store/authSlice';
import { UserRole } from '@/types';
import {
  LayoutDashboard,
  Calendar,
  Package,
  TrendingUp,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useState } from 'react';

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);

  const handleLogout = async () => {
    await dispatch(logout());
    navigate('/login');
  };

  const navigation = {
    customer: [
      { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Book Pickup', href: '/book', icon: Calendar },
      { name: 'My Bookings', href: '/bookings', icon: Package },
    ],
    operations: [
      { name: 'Dashboard', href: '/operations', icon: LayoutDashboard },
      { name: 'Schedule', href: '/operations/schedule', icon: Calendar },
      { name: 'Analytics', href: '/operations/analytics', icon: TrendingUp },
      { name: 'Customers', href: '/operations/customers', icon: Users },
    ],
    driver: [
      { name: 'My Runs', href: '/driver', icon: LayoutDashboard },
      { name: 'Today', href: '/driver/today', icon: Calendar },
    ],
    admin: [
      { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
      { name: 'Users', href: '/admin/users', icon: Users },
      { name: 'Settings', href: '/admin/settings', icon: Settings },
    ],
  };

  const getNavItems = () => {
    if (!user) return [];

    switch (user.role) {
      case UserRole.OPERATIONS:
        return navigation.operations;
      case UserRole.DRIVER:
        return navigation.driver;
      case UserRole.ADMIN:
        return navigation.admin;
      default:
        return navigation.customer;
    }
  };

  const navItems = getNavItems();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="lg:hidden">
        <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-between bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-gray-500 hover:text-gray-600"
            >
              {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
            <h1 className="ml-3 text-lg font-bold text-primary-600">WFS Shuttle</h1>
          </div>
          <button
            onClick={handleLogout}
            className="text-gray-500 hover:text-gray-600"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
        <div className="h-14" />
      </div>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-600 bg-opacity-75 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div
        className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-white shadow-lg transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:static lg:z-0`}
      >
        <div className="flex h-full flex-col">
          <div className="hidden lg:flex h-16 items-center border-b px-6">
            <h1 className="text-xl font-bold text-primary-600">WFS Shuttle</h1>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-6">
            <div className="mb-6">
              <p className="text-sm font-medium text-gray-500">Welcome back,</p>
              <p className="text-lg font-semibold text-gray-900">
                {user?.first_name} {user?.last_name}
              </p>
              <p className="text-sm text-gray-500 capitalize">{user?.role}</p>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <Icon className="mr-3 h-5 w-5" />
                    {item.name}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="border-t p-4">
            <button
              onClick={handleLogout}
              className="flex w-full items-center rounded-lg px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <LogOut className="mr-3 h-5 w-5" />
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="lg:pl-64">
        <main className="min-h-screen p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
