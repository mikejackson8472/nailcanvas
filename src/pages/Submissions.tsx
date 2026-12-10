import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { HandView, MiniHand } from '../components/Nail';
import { StatusTag, fmtDate, fmtDay, useLoad } from '../components/common';
import { api, type SubmissionStatus } from '../lib/api';
import { useAuth } from '../lib/auth';
import { DesignBreakdown, PrintTemplate } from './Designs';

export function Inbox() {
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const inbox = useLoad(() => api.listInbox(), []);
  const list = (inbox.data ?? []).filter((s) => filter === 'all' || ['sent', 'viewed', 'needs_changes'].includes(s.status));
  return (
    <div className="screen">
      <h1>Client designs</h1>
      <div className="tabs">
        <button className={filter === 'open' ? 'on' : ''} onClick={() => setFilter('open')}>To review</button>
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All</button>
      </div>
      {inbox.loading && <p className="muted">Loading…</p>}
      {inbox.error && <div className="error">{inbox.error}</div>}
      {list.map((s) => (
        <Link key={s.id} to={`/inbox/${s.id}`} className="list-item">
          <MiniHand design={s.design} width={9} />
          <div className="grow">
            <b>{s.customer_name ?? 'Client'}</b>
            <span className="small muted">{s.title}{s.appointment_date ? ` · 📅 ${fmtDay(s.appointment_date)}` : ''}</span>
          </div>
          <StatusTag s={s.status} />
        </Link>
      ))}
      {!inbox.loading && !list.length && <div className="empty">Nothing to review right now.</div>}
    </div>
  );
}

/** One submission. Stylists can respond; customers see status and the reply. */
export function SubmissionDetail({ as }: { as: 'stylist' | 'customer' }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { profile } = useAuth();
  const sub = useLoad(() => api.getSubmission(id!), [id]);
  const inv = useLoad(async () => (as === 'stylist' && profile?.uses_inventory ? new Set(await api.getInventory(profile.id)) : null), [as, profile?.id]);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // stylist opening a new design marks it viewed
  useEffect(() => {
    if (as === 'stylist' && sub.data?.status === 'sent') {
      api.respond(sub.data.id, 'viewed').then(() => sub.setData({ ...sub.data!, status: 'viewed' })).catch(() => {});
    }
    if (sub.data?.stylist_reply) setReply(sub.data.stylist_reply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub.data?.id]);

  if (sub.loading) return <div className="screen muted">Loading…</div>;
  const s = sub.data;
  if (!s) return <div className="screen"><div className="error">Not found.</div></div>;

  const respond = async (status: Exclude<SubmissionStatus, 'sent' | 'viewed'>) => {
    setBusy(true);
    setErr(null);
    try {
      await api.respond(s.id, status, reply.trim());
      sub.setData({ ...s, status, stylist_reply: reply.trim() || s.stylist_reply });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const withdraw = async () => {
    if (!confirm('Withdraw this design? Your nail tech won’t see it any more.')) return;
    await api.withdraw(s.id);
    nav('/designs');
  };

  return (
    <div className="screen">
      <div className="no-print">
        <Link to={as === 'stylist' ? '/inbox' : '/designs'} className="small muted">‹ {as === 'stylist' ? 'Client designs' : 'My designs'}</Link>
        {params.get('just') && <div className="notice">✅ Sent to <b>{s.stylist_name}</b>! You’ll see their reply here.</div>}
        <h1>{s.title}</h1>
        <div className="status-line">
          <StatusTag s={s.status} forCustomer={as === 'customer'} />
          <span className="small muted">
            {as === 'stylist' ? `from ${s.customer_name ?? 'client'}` : `to ${s.stylist_name}${s.salon_name ? ` · ${s.salon_name}` : ''}`} · {fmtDate(s.created_at)}
          </span>
        </div>
        {s.appointment_date && <p style={{ margin: '10px 0 0' }}>📅 Appointment: <b>{fmtDay(s.appointment_date)}</b></p>}
        {s.message && (
          <div className="card white">
            <div className="small muted" style={{ fontWeight: 700 }}>{as === 'stylist' ? 'Client’s note' : 'Your note'}</div>
            <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{s.message}</p>
          </div>
        )}
        <HandView design={s.design} width={34} />
        <DesignBreakdown d={s.design} stock={inv.data} />
      </div>

      {as === 'stylist' ? (
        <div className="no-print card">
          <h3 style={{ marginTop: 0 }}>Reply to {s.customer_name?.split(' ')[0] ?? 'client'}</h3>
          <textarea placeholder="e.g. Love it! I’ll order Big Apple Red for you. See you Saturday." value={reply} onChange={(e) => setReply(e.target.value)} maxLength={1000} />
          {err && <div className="error">{err}</div>}
          <button className="btn" onClick={() => respond('accepted')} disabled={busy}>✓ Accept design</button>
          <div className="btn-row">
            <button className="btn alt" onClick={() => respond('needs_changes')} disabled={busy}>Ask for changes</button>
            <button className="btn alt" onClick={() => respond('declined')} disabled={busy}>Decline</button>
          </div>
        </div>
      ) : (
        <div className="no-print">
          {s.stylist_reply ? (
            <div className="card white">
              <div className="small muted" style={{ fontWeight: 700 }}>{s.stylist_name} replied</div>
              <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{s.stylist_reply}</p>
            </div>
          ) : (
            <p className="muted small">{s.status === 'viewed' ? `${s.stylist_name} has seen your design.` : 'Waiting for your nail tech to open it.'}</p>
          )}
          {s.status === 'needs_changes' && s.design_id && <Link className="btn" to={`/studio/${s.design_id}`}>Edit the design</Link>}
          {s.design_id && <Link className="btn alt" to={`/send?design=${s.design_id}&stylist=${s.stylist_id}`}>Send again</Link>}
          {s.status === 'sent' && <button className="btn alt" onClick={withdraw}>Withdraw</button>}
        </div>
      )}

      <h2 className="no-print">Print template</h2>
      <PrintTemplate d={s.design} title={s.title} idLabel={`NC-${s.id.slice(0, 6).toUpperCase()}`} />
      <button className="btn alt no-print" onClick={() => print()}>Print / save as PDF</button>
    </div>
  );
}
