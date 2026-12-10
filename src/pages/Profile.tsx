import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Avatar } from '../components/common';
import { Swatch } from '../components/PolishPicker';
import { BRANDS, FAMILIES, SHADES, type Family } from '../data/polishes';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

export function ProfilePage() {
  const { profile, user, setProfile } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ display_name: '', salon_name: '', city: '', bio: '', instagram: '', accepts_special_orders: true });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile)
      setForm({
        display_name: profile.display_name,
        salon_name: profile.salon_name ?? '',
        city: profile.city ?? '',
        bio: profile.bio ?? '',
        instagram: profile.instagram ?? '',
        accepts_special_orders: profile.accepts_special_orders,
      });
  }, [profile]);

  if (!profile) return <div className="screen muted">Loading…</div>;
  const isStylist = profile.role === 'stylist';

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const p = await api.updateProfile(
        isStylist
          ? { ...form, salon_name: form.salon_name || null, city: form.city || null, bio: form.bio || null, instagram: form.instagram || null }
          : { display_name: form.display_name },
      );
      setProfile(p);
      setMsg('Saved ✓');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="screen">
      <div className="person" style={{ marginBottom: 6 }}>
        <Avatar p={profile} />
        <div>
          <h1 style={{ margin: 0 }}>{profile.display_name}</h1>
          <div className="muted small">{user?.email} · {isStylist ? 'Nail tech' : 'Client'}</div>
        </div>
      </div>
      {params.get('welcome') && <div className="notice">Welcome! Fill in your salon details so clients can find you in the directory.</div>}
      <form onSubmit={save}>
        <label className="field">Name<input required value={form.display_name} onChange={set('display_name')} /></label>
        {isStylist && (
          <>
            <label className="field">Salon name<input value={form.salon_name} onChange={set('salon_name')} /></label>
            <label className="field">City<input placeholder="e.g. Chicago, IL" value={form.city} onChange={set('city')} /></label>
            <label className="field">About you<textarea placeholder="Specialties, styles, experience…" value={form.bio} onChange={set('bio')} maxLength={600} /></label>
            <label className="field">Instagram<input placeholder="@yourhandle" value={form.instagram} onChange={set('instagram')} /></label>
            <label className="row" style={{ gap: 8, fontWeight: 700, fontSize: 14, margin: '12px 0' }}>
              <input type="checkbox" checked={form.accepts_special_orders} onChange={(e) => setForm({ ...form, accepts_special_orders: e.target.checked })} />
              I can order shades I don’t have if there’s time before the appointment
            </label>
          </>
        )}
        {msg && <div className={msg.endsWith('✓') ? 'notice' : 'error'}>{msg}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
      {isStylist && <Link className="btn alt" to="/inventory">🧴 My polish stock {profile.uses_inventory ? '' : '(optional)'}</Link>}
      <button
        className="btn alt"
        onClick={async () => {
          await api.signOut();
          nav('/');
        }}
      >
        Sign out
      </button>
      {api.mode === 'demo' && <p className="small muted" style={{ textAlign: 'center' }}>Demo mode — accounts and designs are saved in this browser only.</p>}
    </div>
  );
}

export function Inventory() {
  const { profile, setProfile } = useAuth();
  const [enabled, setEnabled] = useState(profile?.uses_inventory ?? false);
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [brand, setBrand] = useState<string>(BRANDS[0]);
  const [family, setFamily] = useState<Family | null>(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) api.getInventory(profile.id).then((x) => setIds(new Set(x)));
  }, [profile]);

  const list = useMemo(
    () =>
      SHADES.filter((s) => (q ? `${s.brand} ${s.name} ${s.code ?? ''}`.toLowerCase().includes(q.toLowerCase()) : s.brand === brand) && (!family || s.family === family)),
    [brand, family, q],
  );

  if (!profile) return null;
  const toggle = (id: string) => setIds((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const brandCount = (b: string) => SHADES.filter((s) => s.brand === b && ids.has(s.id)).length;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api.setInventory(enabled ? [...ids] : []);
      setProfile(await api.updateProfile({ uses_inventory: enabled }));
      setMsg('Saved ✓');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <Link to="/profile" className="small muted">‹ Profile</Link>
      <h1>My polish stock</h1>
      <p className="muted">Optional. If you list what you carry, clients see those shades first and know what’s ready for their appointment.</p>
      <div className="card">
        <label className="row" style={{ gap: 10, fontWeight: 800 }}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Show clients which shades I have in stock
        </label>
        {!enabled && <p className="small muted" style={{ margin: '8px 0 0' }}>Off: clients can choose from every brand in the catalogue.</p>}
      </div>
      {enabled && (
        <>
          <p className="small"><b>{ids.size}</b> shades selected</p>
          <input placeholder="Search all brands…" value={q} onChange={(e) => setQ(e.target.value)} />
          {!q && (
            <div className="toolbar" style={{ marginTop: 8 }}>
              {BRANDS.map((b) => (
                <button key={b} className={`chip ${brand === b ? 'on' : ''}`} onClick={() => setBrand(b)}>
                  {b}{brandCount(b) ? ` · ${brandCount(b)}` : ''}
                </button>
              ))}
            </div>
          )}
          <div className="toolbar">
            {FAMILIES.map((f) => (
              <button key={f.id} className={`chip ${family === f.id ? 'on' : ''}`} onClick={() => setFamily(family === f.id ? null : f.id)}>
                <span className="dot" style={{ background: f.swatch }} />{f.label}
              </button>
            ))}
          </div>
          <div className="row" style={{ margin: '8px 0' }}>
            <button className="btn sm alt" onClick={() => setIds((s) => new Set([...s, ...list.map((x) => x.id)]))}>Select all shown</button>
            <button className="btn sm alt" onClick={() => setIds((s) => new Set([...s].filter((x) => !list.some((l) => l.id === x))))}>Clear shown</button>
          </div>
          <div className="swatches">
            {list.map((s) => <Swatch key={s.id} s={s} on={ids.has(s.id)} inStock={ids.has(s.id)} onClick={() => toggle(s.id)} />)}
          </div>
        </>
      )}
      {msg && <div className={msg.endsWith('✓') ? 'notice' : 'error'}>{msg}</div>}
      <button className="btn" onClick={save} disabled={busy} style={{ position: 'sticky', bottom: 76 }}>{busy ? 'Saving…' : 'Save stock list'}</button>
      <p className="small muted">Don’t see a shade you carry? Let us know and we’ll add it to the catalogue.</p>
    </div>
  );
}
