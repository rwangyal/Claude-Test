import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { AppDispatch, RootState } from './store';
import { loadUser } from './store/authSlice';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import BookingPage from './pages/BookingPage';
import TrackingPage from './pages/TrackingPage';
import BookingHistoryPage from './pages/BookingHistoryPage';
import OperationsDashboard from './pages/OperationsDashboard';
import DriverDashboard from './pages/DriverDashboard';
import AdminDashboard from './pages/AdminDashboard';

import PrivateRoute from './components/PrivateRoute';
import LoadingSpinner from './components/LoadingSpinner';
import { UserRole } from './types';

function App() {
  const dispatch = useDispatch<AppDispatch>();
  const { loading, isAuthenticated, user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    dispatch(loadUser());
  }, [dispatch]);

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  return (
    <Router>
      <Toaster position="top-right" />
      <Routes>
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/dashboard" /> : <LoginPage />}
        />
        <Route
          path="/register"
          element={isAuthenticated ? <Navigate to="/dashboard" /> : <RegisterPage />}
        />

        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              {user?.role === UserRole.OPERATIONS ? (
                <OperationsDashboard />
              ) : user?.role === UserRole.DRIVER ? (
                <DriverDashboard />
              ) : user?.role === UserRole.ADMIN ? (
                <AdminDashboard />
              ) : (
                <DashboardPage />
              )}
            </PrivateRoute>
          }
        />

        <Route
          path="/book"
          element={
            <PrivateRoute roles={[UserRole.CUSTOMER]}>
              <BookingPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/tracking/:bookingId"
          element={
            <PrivateRoute>
              <TrackingPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/bookings"
          element={
            <PrivateRoute roles={[UserRole.CUSTOMER]}>
              <BookingHistoryPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/operations"
          element={
            <PrivateRoute roles={[UserRole.OPERATIONS, UserRole.ADMIN]}>
              <OperationsDashboard />
            </PrivateRoute>
          }
        />

        <Route
          path="/driver"
          element={
            <PrivateRoute roles={[UserRole.DRIVER]}>
              <DriverDashboard />
            </PrivateRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <PrivateRoute roles={[UserRole.ADMIN]}>
              <AdminDashboard />
            </PrivateRoute>
          }
        />

        <Route path="/" element={<Navigate to="/dashboard" />} />
        <Route path="*" element={<Navigate to="/dashboard" />} />
      </Routes>
    </Router>
  );
}

export default App;
