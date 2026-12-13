import { Ticket } from 'lucide-react';
import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-violet-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto mb-6 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20">
          <Ticket className="h-5 w-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-slate-900">EventPass</span>
      </div>

      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
        <Outlet />
      </div>
    </div>
  );
}
