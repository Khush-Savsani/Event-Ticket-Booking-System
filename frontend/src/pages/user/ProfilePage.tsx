import { CheckCircle2, KeyRound, Loader2, Shield, User as UserIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { PasswordInput } from '../../components';
import {
  extractZodFieldErrors,
  strongPasswordSchema,
  trimmedNameSchema,
} from '../../features/auth';
import { useAuth, useToast } from '../../hooks';
import { ApiClientError, usersService } from '../../services';
import { formatDateTime } from '../../utils';

const updateProfileFormSchema = z.strictObject({
  name: trimmedNameSchema,
});

const changePasswordFormSchema = z
  .strictObject({
    currentPassword: z
      .string({ error: 'Current password is required' })
      .min(1, 'Current password must not be empty'),
    newPassword: strongPasswordSchema,
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from current password',
    path: ['newPassword'],
  });

interface ChangePasswordErrors {
  currentPassword?: string;
  newPassword?: string;
}

export function ProfilePage() {
  const { user, refreshUser, clearAuth } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<ChangePasswordErrors>({});
  const [passwordFormError, setPasswordFormError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  async function handleUpdateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingProfile) {
      return;
    }

    const parsed = updateProfileFormSchema.safeParse({ name });
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? 'Invalid name');
      return;
    }

    setNameError(null);
    setIsSavingProfile(true);

    try {
      const response = await usersService.updateProfile(parsed.data);
      setName(response.user.name);
      await refreshUser();
      showToast(response.message, 'success');
    } catch (error) {
      const msg =
        error instanceof ApiClientError ? error.message : 'Unable to update profile.';
      setNameError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChangingPassword) {
      return;
    }

    setPasswordFormError(null);
    const parsed = changePasswordFormSchema.safeParse({ currentPassword, newPassword });

    if (!parsed.success) {
      setPasswordErrors(extractZodFieldErrors<ChangePasswordErrors>(parsed.error));
      return;
    }

    setPasswordErrors({});
    setIsChangingPassword(true);

    try {
      const response = await usersService.changePassword(parsed.data);
      showToast(response.message, 'success');
      clearAuth();
      navigate('/login', { replace: true });
    } catch (error) {
      const msg =
        error instanceof ApiClientError ? error.message : 'Unable to change password.';
      setPasswordFormError(msg);
      showToast(msg, 'error');
    } finally {
      setIsChangingPassword(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account &amp; Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your personal details and keep your account secure.
        </p>
      </div>

      {/* Account Overview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <UserIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
              <p className="text-sm text-slate-500">{user?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Shield className="h-3.5 w-3.5" />
              {user?.role}
            </span>
            {user?.isEmailVerified && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified Email
              </span>
            )}
          </div>
        </div>

        {user?.createdAt && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
            Member since <span className="font-medium text-slate-700">{formatDateTime(user.createdAt)}</span>
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Update Profile */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Profile Information</h2>
          <p className="mt-1 text-sm text-slate-500">Update your display name.</p>

          <form onSubmit={(e) => void handleUpdateProfile(e)} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="profile-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                value={user?.email ?? ''}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) {
                    setNameError(null);
                  }
                }}
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                  nameError
                    ? 'border-rose-500/80 focus:border-rose-400 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                }`}
              />
              {nameError && <p className="mt-1.5 text-xs font-medium text-rose-600">{nameError}</p>}
            </div>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSavingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSavingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </section>

        {/* Change Password */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">Change Password</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Changing your password will sign you out and require logging in again.
          </p>

          {passwordFormError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {passwordFormError}
            </div>
          )}

          <form onSubmit={(e) => void handleChangePassword(e)} noValidate className="mt-5 space-y-4">
            <PasswordInput
              id="current-password"
              label="Current Password"
              variant="light"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (passwordErrors.currentPassword) {
                  setPasswordErrors((prev) => ({ ...prev, currentPassword: undefined }));
                }
                if (passwordFormError) {
                  setPasswordFormError(null);
                }
              }}
              placeholder="Enter current password"
              error={passwordErrors.currentPassword}
            />

            <PasswordInput
              id="new-password"
              label="New Password"
              variant="light"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (passwordErrors.newPassword) {
                  setPasswordErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
                if (passwordFormError) {
                  setPasswordFormError(null);
                }
              }}
              placeholder="Enter strong new password"
              error={passwordErrors.newPassword}
            />

            <button
              type="submit"
              disabled={isChangingPassword}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isChangingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              {isChangingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
