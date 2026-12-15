import { useState, type FormEvent } from 'react';
import { changePassword, getApiErrorMessage, updateMe } from '../api/auth';
import { useAuth } from '../context/AuthContext';

const currencies = ['ETB', 'USD', 'EUR', 'GBP'];

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [currency, setCurrency] = useState(user?.currency ?? 'ETB');
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');
    setProfileSubmitting(true);
    try {
      const updated = await updateMe({ name: name.trim(), currency });
      updateUser(updated);
      setProfileMessage('Profile updated.');
    } catch (requestError) {
      setProfileError(getApiErrorMessage(requestError, 'Unable to update your profile.'));
    } finally {
      setProfileSubmitting(false);
    }
  };

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setPasswordSubmitting(true);
    try {
      const result = await changePassword(currentPassword, newPassword);
      setPasswordMessage(result.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (requestError) {
      setPasswordError(getApiErrorMessage(requestError, 'Unable to change your password.'));
    } finally {
      setPasswordSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-sidebar">Profile</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-sidebar">Personal details</h2>
          <form className="mt-5 space-y-4" onSubmit={saveProfile}>
            <label className="block text-sm font-medium">
              Name
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>
            <label className="block text-sm font-medium">
              Currency
              <select
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none focus:border-primary"
              >
                {currencies.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            {profileError && <p className="text-sm text-expense">{profileError}</p>}
            {profileMessage && <p className="text-sm text-income">{profileMessage}</p>}
            <button
              type="submit"
              disabled={profileSubmitting}
              className="rounded-lg bg-primary px-4 py-2.5 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {profileSubmitting ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        </section>

        <section className="rounded-card border border-border bg-card p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-sidebar">Change password</h2>
          <form className="mt-5 space-y-4" onSubmit={savePassword}>
            <label className="block text-sm font-medium">
              Current password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>
            <label className="block text-sm font-medium">
              New password
              <input
                type="password"
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>
            <label className="block text-sm font-medium">
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none focus:border-primary"
              />
            </label>
            {passwordError && <p className="text-sm text-expense">{passwordError}</p>}
            {passwordMessage && <p className="text-sm text-income">{passwordMessage}</p>}
            <button
              type="submit"
              disabled={passwordSubmitting}
              className="rounded-lg bg-primary px-4 py-2.5 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {passwordSubmitting ? 'Updating...' : 'Change password'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
