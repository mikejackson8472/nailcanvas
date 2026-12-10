import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Profile, Role, SubmissionStatus } from '../lib/api';
import { useAuth } from '../lib/auth';

export const STATUS: Record<SubmissionStatus, { label: string; cls: string }> = {
  sent: { label: 'New', cls: 'new' },
  viewed: { label: 'Viewed', cls: '' },
  accepted: { label: 'Accepted', cls: 'ok' },
  needs_changes: { label: 'Needs changes', cls: 'warn' },
  declined: { label: 'Declined', cls: 'bad' },
};

export function StatusTag({ s, forCustomer }: { s: SubmissionStatus; forCustomer?: boolean }) {
  const st = STATUS[s];
  return <span className={`tag ${st.cls}`}>{forCustomer && s === 'sent' ? 'Sent' : st.label}</span>;
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

export function Avatar({ p }: { p: Pick<Profile, 'display_name'> }) {
  return <div className="avatar">{initials(p.display_name)}</div>;
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
export const fmtDay = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** Redirects to login when signed out, or home when the role doesn't match. */
export function RequireAuth({ role, children }: { role?: Role; children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="screen muted">Loading…</div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (role && profile && profile.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** Small async loader hook. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fn()
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError((e as Error).message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, setData, error, loading, reload: () => setTick((t) => t + 1) };
}
