import { CalendarCheck2, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="relative flex min-h-screen bg-slate-950 text-slate-100">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute right-0 bottom-0 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
      </div>

      {/* Left Brand / Event Showcase Panel (Desktop Split-Screen) */}
      <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden border-r border-slate-800/80 bg-gradient-to-br from-slate-950 via-indigo-950/90 to-violet-950/80 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
            <Ticket className="h-6 w-6" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-white">EventPass</span>
        </div>

        <div className="my-auto max-w-lg space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Live Concerts, Conferences & Sports
          </div>

          <h1 className="text-4xl leading-tight font-bold tracking-tight text-white xl:text-5xl">
            Book unforgettable live experiences in seconds.
          </h1>

          <p className="text-base leading-relaxed text-slate-300">
            Discover upcoming events, reserve seats with real-time availability, and manage your
            tickets securely in one place.
          </p>

          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <CalendarCheck2 className="mb-2 h-5 w-5 text-violet-400" />
              <p className="text-sm font-semibold text-white">Instant Seat Locking</p>
              <p className="mt-1 text-xs text-slate-400">
                Real-time seat availability with instant booking confirmation.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <ShieldCheck className="mb-2 h-5 w-5 text-indigo-400" />
              <p className="text-sm font-semibold text-white">Verified & Secure</p>
              <p className="mt-1 text-xs text-slate-400">
                OTP email verification and HttpOnly session protection.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Event Ticket Booking System &bull; Secure Session Architecture
        </p>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="relative z-10 flex w-full flex-col items-center justify-center px-4 py-10 sm:px-8 lg:w-1/2">
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
            <Ticket className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-white">EventPass</span>
        </div>

        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/75 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
