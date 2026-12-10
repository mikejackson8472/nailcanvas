import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, type Role } from '../lib/api';
import { useAuth } from '../lib/auth';

export function Login() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { refresh } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api.signIn(email, password);
      await refresh();
      nav(params.get('next') || '/', { replace: true });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <h1>Welcome back</h1>
      <p className="muted">Sign in to your NailCanvas account.</p>
      <form onSubmit={submit}>
        <label className="field">Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field">Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {err && <div className="error">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="muted" style={{ textAlign: 'center' }}>
        New here? <Link to={`/signup${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`}><b>Create an account</b></Link>
      </p>
      {api.mode === 'demo' && (
        <div className="notice">
          <b>Demo mode.</b> Try a sample stylist account: <code>jasmine@demo.nailcanvas</code> / <code>demo1234</code>, or create your own customer account.
        </div>
      )}
    </div>
  );
}

export function Signup() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { refresh } = useAuth();
  const [role, setRole] = useState<Role>((params.get('role') as Role) === 'stylist' ? 'stylist' : 'customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await api.signUp(email, password, role, name.trim());
      if (r.needsConfirmation) return setConfirmSent(true);
      await refresh();
      nav(role === 'stylist' ? '/profile?welcome=1' : params.get('next') || '/', { replace: true });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (confirmSent)
    return (
      <div className="screen">
        <h1>Check your email</h1>
        <p className="muted">We sent a confirmation link to <b>{email}</b>. Open it to finish creating your account, then sign in.</p>
        <Link className="btn" to="/login">Go to sign in</Link>
      </div>
    );

  return (
    <div className="screen">
      <h1>Create your account</h1>
      <div className="grid" style={{ margin: '14px 0' }}>
        <button type="button" className={`option ${role === 'customer' ? 'selected' : ''}`} onClick={() => setRole('customer')} style={{ padding: 16 }}>
          💅<br />I’m a client
          <div className="small muted" style={{ fontWeight: 500, marginTop: 4 }}>Design sets & send them to my nail tech</div>
        </button>
        <button type="button" className={`option ${role === 'stylist' ? 'selected' : ''}`} onClick={() => setRole('stylist')} style={{ padding: 16 }}>
          🎨<br />I’m a nail tech
          <div className="small muted" style={{ fontWeight: 500, marginTop: 4 }}>List my salon & receive client designs</div>
        </button>
      </div>
      <form onSubmit={submit}>
        <label className="field">{role === 'stylist' ? 'Your name (shown to clients)' : 'Your name'}<input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
        <label className="field">Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label className="field">Password<input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
        {err && <div className="error">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="muted" style={{ textAlign: 'center' }}>Already have an account? <Link to="/login"><b>Sign in</b></Link></p>
    </div>
  );
}
