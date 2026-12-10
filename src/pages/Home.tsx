import { Link } from 'react-router-dom';
import { MiniHand } from '../components/Nail';
import { StatusTag, fmtDate, useLoad } from '../components/common';
import { THEMES } from '../design/presets';
import { blankDesign, type DesignData } from '../design/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

const showcase = (id: string): DesignData => ({ ...blankDesign(), shape: 'almond', length: 'long', nails: THEMES.find((t) => t.id === id)!.build() });

export default function Home() {
  const { user, profile } = useAuth();
  if (!user) return <Landing />;
  if (profile?.role === 'stylist') return <StylistHome />;
  return <CustomerHome />;
}

function Landing() {
  return (
    <div className="screen">
      <div className="hero">
        <span className="badge">FOR CLIENTS & NAIL TECHS</span>
        <h1 style={{ marginTop: 10 }}>Design your nails. Send them to your tech.</h1>
        <p className="muted">Build all 10 nails with real polish shades from OPI, DND, CND, Essie and more, then send the design straight to your nail tech.</p>
        <MiniHand design={showcase('galaxy')} />
      </div>
      <Link className="btn" to="/signup">Create a free account</Link>
      <Link className="btn alt" to="/login">Sign in</Link>
      <Link className="btn alt" to="/studio">Try the design studio</Link>
      <div className="card">
        <h3>💅 For clients</h3>
        <p className="muted small">Pick a shape and length, then draw freehand or use shapes, patterns and ready-made themes. Save sets and favourites, and send them to your stylist.</p>
        <h3>🎨 For nail techs</h3>
        <p className="muted small">Get listed in the stylist directory, receive exact client designs with the shade list, and optionally mark which polishes you stock.</p>
        <Link className="link" to="/signup?role=stylist">Join as a nail tech →</Link>
      </div>
    </div>
  );
}

function CustomerHome() {
  const { profile } = useAuth();
  const designs = useLoad(() => api.listDesigns(), []);
  const sent = useLoad(() => api.listSent(), []);
  const recent = designs.data?.slice(0, 4) ?? [];
  const replies = sent.data?.filter((s) => s.status !== 'sent' && s.status !== 'viewed').slice(0, 3) ?? [];

  return (
    <div className="screen">
      <h1>Hi {profile?.display_name.split(' ')[0] || 'there'} 👋</h1>
      <div className="hero">
        <h2 style={{ marginTop: 0 }}>Start a new set</h2>
        <p className="muted small">Choose your shape & length, then make every nail yours.</p>
        <Link className="btn" to="/studio?new=1">Open the design studio</Link>
        <Link className="btn alt" to="/studio" style={{ background: '#fff' }}>Continue where I left off</Link>
      </div>

      {replies.length > 0 && (
        <>
          <h2>Replies from your stylists</h2>
          {replies.map((s) => (
            <Link key={s.id} to={`/sent/${s.id}`} className="list-item">
              <div className="grow"><b>{s.title}</b><span className="small muted">{s.stylist_name} · {fmtDate(s.updated_at)}</span></div>
              <StatusTag s={s.status} forCustomer />
            </Link>
          ))}
        </>
      )}

      <div className="row" style={{ marginTop: 14 }}>
        <h2 style={{ flex: 1, margin: 0 }}>Recent designs</h2>
        <Link to="/designs" className="small"><b>See all</b></Link>
      </div>
      {designs.loading ? (
        <p className="muted">Loading…</p>
      ) : recent.length ? (
        <div className="grid" style={{ marginTop: 10 }}>
          {recent.map((d) => (
            <Link key={d.id} to={`/designs/${d.id}`} className="tile">
              <MiniHand design={d.data} />
              <div className="title">{d.title}</div>
              <div className="sub">{d.is_draft ? 'Draft · ' : ''}{fmtDate(d.updated_at)}</div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty">No saved designs yet.</div>
      )}

      <Link className="btn alt" to="/stylists" style={{ marginTop: 16 }}>Find a nail tech</Link>
    </div>
  );
}

function StylistHome() {
  const { profile } = useAuth();
  const inbox = useLoad(() => api.listInbox(), []);
  const fresh = inbox.data?.filter((s) => s.status === 'sent') ?? [];
  const incomplete = profile && (!profile.salon_name || !profile.city || !profile.bio);
  return (
    <div className="screen">
      <h1>Hi {profile?.display_name.split(' ')[0]} 👋</h1>
      {incomplete && (
        <div className="notice">
          Clients choose stylists from the directory. <Link to="/profile"><b>Finish your profile</b></Link> so they can find you.
        </div>
      )}
      <div className="grid">
        <Link to="/inbox" className="card" style={{ textDecoration: 'none', margin: 0 }}>
          <div style={{ fontSize: 30, fontWeight: 900 }}>{inbox.loading ? '–' : fresh.length}</div>
          <div className="muted small">new client designs</div>
        </Link>
        <Link to="/inventory" className="card" style={{ textDecoration: 'none', margin: 0 }}>
          <div style={{ fontSize: 30, fontWeight: 900 }}>🧴</div>
          <div className="muted small">{profile?.uses_inventory ? 'Manage my stock' : 'Stock list (optional)'}</div>
        </Link>
      </div>
      <h2 style={{ marginTop: 18 }}>Latest</h2>
      {(inbox.data ?? []).slice(0, 5).map((s) => (
        <Link key={s.id} to={`/inbox/${s.id}`} className="list-item">
          <MiniHandSmall d={s.design} />
          <div className="grow"><b>{s.title}</b><span className="small muted">{s.customer_name} · {fmtDate(s.created_at)}</span></div>
          <StatusTag s={s.status} />
        </Link>
      ))}
      {inbox.data?.length === 0 && <div className="empty">No designs yet. They’ll show up here when clients send them.</div>}
    </div>
  );
}

export function MiniHandSmall({ d }: { d: DesignData }) {
  return (
    <div style={{ flex: '0 0 auto' }}>
      <MiniHand design={d} width={9} />
    </div>
  );
}
