import { useMemo, useState, type FormEvent } from 'react';
import {
  useAddDayOff,
  useChangePassword,
  useDaysOff,
  useDeleteDayOff,
  useMe,
  useUpdateSettings,
} from '../api/hooks';
import { ErrorNote, Loading } from '../components/Feedback';
import { formatDate, todayIn } from '../lib/format';

function timeZones(current: string): string[] {
  const list =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return list.includes(current) ? list : [current, ...list];
}

function Profile() {
  const me = useMe();
  const update = useUpdateSettings();
  const user = me.data!;
  const [displayName, setDisplayName] = useState(user.displayName);
  const [timezone, setTimezone] = useState(user.timezone);
  const [streakMinimum, setStreakMinimum] = useState(String(user.streakMinimum));
  const zones = useMemo(() => timeZones(user.timezone), [user.timezone]);

  function submit(e: FormEvent) {
    e.preventDefault();
    update.mutate({
      displayName: displayName.trim(),
      timezone,
      streakMinimum: Number(streakMinimum),
    });
  }

  return (
    <form onSubmit={submit} className="card space-y-4" aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="text-xl">
        Profile
      </h2>
      <p className="text-sm text-muted">Signed in as {user.email}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="displayName">
            Name
          </label>
          <input
            id="displayName"
            className="input"
            maxLength={80}
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="timezone">
            Time zone
          </label>
          <select
            id="timezone"
            className="input"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            {zones.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="streakMinimum">
            Streak minimum (words a day)
          </label>
          <input
            id="streakMinimum"
            className="input num"
            inputMode="numeric"
            value={streakMinimum}
            onChange={(e) => setStreakMinimum(e.target.value.replace(/[^\d]/g, ''))}
          />
        </div>
      </div>
      <ErrorNote error={update.error} />
      {update.isSuccess && (
        <p role="status" className="text-sm text-ahead">
          Saved.
        </p>
      )}
      <button className="btn-primary" disabled={update.isPending}>
        Save profile
      </button>
    </form>
  );
}

function DaysOff() {
  const me = useMe();
  const daysOff = useDaysOff();
  const add = useAddDayOff();
  const remove = useDeleteDayOff();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const [date, setDate] = useState(today);
  const [until, setUntil] = useState('');
  const [reason, setReason] = useState('');
  const upcoming = (daysOff.data ?? []).filter((d) => d.date >= today);

  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate(
      { date, ...(until ? { until } : {}), reason: reason.trim() || null },
      {
        onSuccess: () => {
          setUntil('');
          setReason('');
        },
      },
    );
  }

  return (
    <section className="card space-y-4" aria-labelledby="daysoff-heading">
      <div>
        <h2 id="daysoff-heading" className="text-xl">
          Days off
        </h2>
        <p className="mt-1 text-sm text-muted">
          Holidays and sick days. They are skipped by every project's pace and never break your
          streak.
        </p>
      </div>
      <form
        onSubmit={submit}
        className="grid gap-2 sm:grid-cols-[9rem_9rem_1fr_auto] sm:items-end"
        aria-label="Add days off"
      >
        <div>
          <label className="label" htmlFor="off-from">
            From
          </label>
          <input
            id="off-from"
            type="date"
            className="input"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="off-until">
            Until <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="off-until"
            type="date"
            className="input"
            min={date}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="off-reason">
            Reason
          </label>
          <input
            id="off-reason"
            className="input"
            maxLength={120}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional"
          />
        </div>
        <button className="btn-secondary" disabled={add.isPending}>
          Add
        </button>
      </form>
      <ErrorNote error={add.error} />
      {daysOff.isPending ? (
        <Loading label="Loading days off…" />
      ) : upcoming.length === 0 ? (
        <p className="text-sm text-muted">No upcoming days off.</p>
      ) : (
        <ul className="divide-y divide-line">
          {upcoming.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-medium">{formatDate(d.date, true)}</span>
                {d.reason && <span className="text-muted"> · {d.reason}</span>}
              </span>
              <button
                className="text-xs text-muted hover:text-behind"
                onClick={() => remove.mutate(d.id)}
                aria-label={`Remove day off ${formatDate(d.date)}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Password() {
  const change = useChangePassword();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          setCurrent('');
          setNew('');
        },
      },
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-4" aria-labelledby="password-heading">
      <h2 id="password-heading" className="text-xl">
        Password
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="currentPassword">
            Current password
          </label>
          <input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            className="input"
            required
            value={currentPassword}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="newPassword">
            New password
          </label>
          <input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            className="input"
            required
            value={newPassword}
            onChange={(e) => setNew(e.target.value)}
          />
        </div>
      </div>
      <ErrorNote error={change.error} />
      {change.isSuccess && (
        <p role="status" className="text-sm text-ahead">
          Password changed. Other browsers were signed out.
        </p>
      )}
      <button className="btn-secondary" disabled={change.isPending}>
        Change password
      </button>
    </form>
  );
}

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl">Settings</h1>
      <Profile />
      <DaysOff />
      <Password />
    </div>
  );
}
