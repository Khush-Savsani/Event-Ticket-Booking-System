import {
  CalendarDays,
  LogOut,
  ShieldCheck,
  Ticket,
  TicketCheck,
  User as UserIcon,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ConfirmationModal } from '../components';
import { useAuth, useToast } from '../hooks';

export function AppLayout() {
  const { user, isAdmin, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleConfirmLogout() {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    try {
      await logout();
      setIsLogoutOpen(false);
      showToast('Logged out successfully.', 'success');
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
                <Ticket className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900">EventPass</span>
            </NavLink>

            <nav className="hidden items-center gap-1 md:flex">
              <NavLink to="/" end className={navLinkClass}>
                <CalendarDays className="h-4 w-4" />
                Events
              </NavLink>
              <NavLink to="/my-bookings" className={navLinkClass}>
                <TicketCheck className="h-4 w-4" />
                My Bookings
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin/events" className={navLinkClass}>
                  <ShieldCheck className="h-4 w-4" />
                  Admin Panel
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <NavLink to="/profile" className={navLinkClass}>
              <UserIcon className="h-4 w-4" />
              <span className="hidden sm:inline">{user?.name ?? 'Profile'}</span>
              {isAdmin && (
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                  ADMIN
                </span>
              )}
            </NavLink>

            <button
              type="button"
              onClick={() => setIsLogoutOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          <NavLink to="/" end className={navLinkClass}>
            <CalendarDays className="h-4 w-4" />
            Events
          </NavLink>
          <NavLink to="/my-bookings" className={navLinkClass}>
            <TicketCheck className="h-4 w-4" />
            My Bookings
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin/events" className={navLinkClass}>
              <ShieldCheck className="h-4 w-4" />
              Admin
            </NavLink>
          )}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <ConfirmationModal
        isOpen={isLogoutOpen}
        title="Log Out?"
        message="Are you sure you want to log out of your account?"
        confirmLabel="Yes, Log Out"
        cancelLabel="Stay Logged In"
        isLoading={isLoggingOut}
        variant="danger"
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => {
          if (!isLoggingOut) {
            setIsLogoutOpen(false);
          }
        }}
      />
    </div>
  );
}
