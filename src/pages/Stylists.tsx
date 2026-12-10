import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MiniHand } from '../components/Nail';
import { Avatar, useLoad } from '../components/common';
import { api, type Profile } from '../lib/api';

export function Stylists() {
  const [q, setQ] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const list = useLoad(() => api.listStylists(), []);
  const favs = useLoad(() => api.listFavorites('stylist'), []);
  const favSet = new Set(favs.data ?? []);
  const shown = (list.data ?? []).filter((s) => {
    if (onlyFav && !favSet.has(s.id)) return false;
    const t = q.trim().toLowerCase();
    return !t || `${s.display_name} ${s.salon_name ?? ''} ${s.city ?? ''}`.toLowerCase().includes(t);
  });
  return (
    <div className="screen">
      <h1>Nail techs</h1>
      <p className="muted">Choose who to send your designs to.</p>
      <input placeholder="Search by name, salon or city…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="toolbar" style={{ marginTop: 8 }}>
        <button className={`chip ${!onlyFav ? 'on' : ''}`} onClick={() => setOnlyFav(false)}>All</button>
        <button className={`chip ${onlyFav ? 'on' : ''}`} onClick={() => setOnlyFav(true)}>♥ My favourites</button>
      </div>
      {list.loading && <p className="muted">Loading…</p>}
      {list.error && <div className="error">{list.error}</div>}
      {shown.map((s) => (
        <Link key={s.id} to={`/stylists/${s.id}`} className="list-item">
          <Avatar p={s} />
          <div className="grow">
            <b>{s.display_name} {favSet.has(s.id) && <span style={{ color: '#d63863' }}>♥</span>}</b>
            <span className="small muted">{[s.salon_name, s.city].filter(Boolean).join(' · ') || 'Nail tech'}</span>
          </div>
          <span className="muted">›</span>
        </Link>
      ))}
      {!list.loading && !shown.length && <div className="empty">{onlyFav ? 'No favourite stylists yet.' : 'No nail techs found.'}</div>}
    </div>
  );
}

export function StylistDetail() {
  const { id } = useParams();
  const p = useLoad(() => api.getProfile(id!), [id]);
  const inv = useLoad(() => api.getInventory(id!), [id]);
  const favs = useLoad(() => api.listFavorites('stylist'), []);
  const isFav = favs.data?.includes(id!) ?? false;

  if (p.loading) return <div className="screen muted">Loading…</div>;
  const s = p.data;
  if (!s || s.role !== 'stylist') return <div className="screen"><div className="error">Stylist not found.</div></div>;

  const toggle = async () => {
    favs.setData(isFav ? favs.data!.filter((x) => x !== s.id) : [...(favs.data ?? []), s.id]);
    await api.setFavorite('stylist', s.id, !isFav);
  };

  return (
    <div className="screen">
      <Link to="/stylists" className="small muted">‹ All nail techs</Link>
      <div className="person" style={{ margin: '14px 0' }}>
        <Avatar p={s} />
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0 }}>{s.display_name}</h1>
          <div className="muted">{[s.salon_name, s.city].filter(Boolean).join(' · ')}</div>
        </div>
        <button className="icon-btn" style={{ fontSize: 20, height: 42, color: isFav ? '#d63863' : undefined }} onClick={toggle} aria-label="Favourite stylist">
          {isFav ? '♥' : '♡'}
        </button>
      </div>
      {s.bio && <p>{s.bio}</p>}
      {s.instagram && <p className="small muted">Instagram: <b>{s.instagram}</b></p>}
      <div className="card">
        {s.uses_inventory && (inv.data?.length ?? 0) > 0 ? (
          <p className="small" style={{ margin: 0 }}>🧴 Lists <b>{inv.data!.length}</b> polishes in stock — they’re shown first when you design for {s.display_name.split(' ')[0]}.</p>
        ) : (
          <p className="small" style={{ margin: 0 }}>🧴 Doesn’t list stock — any catalogue shade can be requested.</p>
        )}
        <p className="small" style={{ margin: '8px 0 0' }}>
          {s.accepts_special_orders ? '✅ Happy to order shades for your appointment if there’s time.' : 'ℹ️ Works from in-stock shades only.'}
        </p>
      </div>
      <Link className="btn" to={`/send?stylist=${s.id}`}>Send a design</Link>
      <Link className="btn alt" to={`/studio?new=1&for=${s.id}`}>Design something for {s.display_name.split(' ')[0]}</Link>
    </div>
  );
}

export function Send() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const designs = useLoad(() => api.listDesigns(), []);
  const stylists = useLoad(() => api.listStylists(), []);
  const [designId, setDesignId] = useState(params.get('design') || '');
  const [stylistId, setStylistId] = useState(params.get('stylist') || '');
  const [message, setMessage] = useState('');
  const [date, setDate] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const design = designs.data?.find((d) => d.id === designId);
  const stylist: Profile | undefined = stylists.data?.find((s) => s.id === stylistId);
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!design || !stylist) return;
    setBusy(true);
    setErr(null);
    try {
      if (design.is_draft) await api.saveDesign({ id: design.id, title: design.title, data: design.data, is_draft: false });
      const s = await api.sendDesign({ design_id: design.id, stylist_id: stylist.id, title: design.title, design: design.data, message: message.trim(), appointment_date: date || null });
      nav(`/sent/${s.id}?just=1`, { replace: true });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <h1>Send a design</h1>
      <p className="muted">Your nail tech gets an exact copy of the set, with every polish listed.</p>
      <form onSubmit={submit}>
        <label className="field">Design
          <select required value={designId} onChange={(e) => setDesignId(e.target.value)}>
            <option value="">Choose a design…</option>
            {designs.data?.map((d) => <option key={d.id} value={d.id}>{d.title}{d.is_draft ? ' (draft)' : ''}</option>)}
          </select>
        </label>
        {design && <MiniHand design={design.data} />}
        {designs.data?.length === 0 && <div className="notice">You don’t have any saved designs yet. <Link to="/studio?new=1"><b>Create one</b></Link>.</div>}
        <label className="field">Nail tech
          <select required value={stylistId} onChange={(e) => setStylistId(e.target.value)}>
            <option value="">Choose a nail tech…</option>
            {stylists.data?.map((s) => <option key={s.id} value={s.id}>{s.display_name}{s.salon_name ? ` · ${s.salon_name}` : ''}</option>)}
          </select>
        </label>
        <label className="field">Appointment date <span className="muted">(optional)</span>
          <input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">Message <span className="muted">(optional)</span>
          <textarea placeholder="e.g. Can we do the accent nail in chrome? I’m booked for Saturday at 2." value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} />
        </label>
        {err && <div className="error">{err}</div>}
        <button className="btn" disabled={busy || !design || !stylist}>{busy ? 'Sending…' : stylist ? `Send to ${stylist.display_name}` : 'Send'}</button>
      </form>
    </div>
  );
}
