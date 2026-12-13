import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './components';
import { AuthProvider, ToastProvider } from './context';
import { AppLayout, AuthLayout } from './layouts';
import { AdminEventsPlaceholder } from './pages/admin';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyOtpPage,
} from './pages/public';
import {
  EventsDashboardPlaceholder,
  MyBookingsPlaceholder,
  ProfilePlaceholder,
} from './pages/user';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public Auth Routes */}
            <Route element={<PublicOnlyRoute />}>
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-otp" element={<VerifyOtpPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
              </Route>
            </Route>

            {/* Protected User & Admin Routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<EventsDashboardPlaceholder />} />
                <Route path="/my-bookings" element={<MyBookingsPlaceholder />} />
                <Route path="/profile" element={<ProfilePlaceholder />} />
              </Route>
            </Route>

            {/* Admin-Only Routes */}
            <Route element={<AdminRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/admin/events" element={<AdminEventsPlaceholder />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
