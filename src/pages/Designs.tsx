import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { HandView, MiniHand, NailView } from '../components/Nail';
import { StatusTag, fmtDate, useLoad } from '../components/common';
import { getShade, shadeLabel } from '../data/polishes';
import { LENGTHS, NAIL_NAMES, SHAPES, shadesUsed, type DesignData } from '../design/types';
import { api } from '../lib/api';

type Tab = 'all' | 'fav' | 'drafts' | 'sent';

export function Designs() {
  const [tab, setTab] = useState<Tab>('all');
  const designs = useLoad(() => api.listDesigns(), []);
  const favs = useLoad(() => api.listFavorites('design'), []);
  const sent = useLoad(() => api.listSent(), []);
  const favSet = new Set(favs.data ?? []);

  const toggleFav = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    const on = !favSet.has(id);
    favs.setData(on ? [...(favs.data ?? []), id] : (favs.data ?? []).filter((x) => x !== id));
    await api.setFavorite('design', id, on);
  };

  const list = (designs.data ?? []).filter((d) => (tab === 'fav' ? favSet.has(d.id) : tab === 'drafts' ? d.is_draft : true));

  return (
    <div className="screen">
      <div className="row">
        <h1 style={{ flex: 1 }}>My designs</h1>
        <Link to="/studio?new=1" className="btn sm">＋ New</Link>
      </div>
      <div className="tabs">
        <button className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All</button>
        <button className={tab === 'fav' ? 'on' : ''} onClick={() => setTab('fav')}>♥ Favourites</button>
        <button className={tab === 'drafts' ? 'on' : ''} onClick={() => setTab('drafts')}>Drafts</button>
        <button className={tab === 'sent' ? 'on' : ''} onClick={() => setTab('sent')}>Sent</button>
      </div>

      {designs.error && <div className="error">{designs.error}</div>}

      {tab === 'sent' ? (
        sent.data?.length ? (
          sent.data.map((s) => (
            <Link key={s.id} to={`/sent/${s.id}`} className="list-item">
              <MiniHand design={s.design} width={9} />
              <div className="grow">
                <b>{s.title}</b>
                <span className="small muted">to {s.stylist_name} · {fmtDate(s.created_at)}</span>
              </div>
              <StatusTag s={s.status} forCustomer />
            </Link>
          ))
        ) : (
          <div className="empty">You haven’t sent a design yet.</div>
        )
      ) : designs.loading ? (
        <p className="muted">Loading…</p>
      ) : list.length ? (
        <div className="grid">
          {list.map((d) => (
            <Link key={d.id} to={`/designs/${d.id}`} className="tile">
              <MiniHand design={d.data} />
              <button className={`fav ${favSet.has(d.id) ? 'on' : ''}`} onClick={(e) => toggleFav(d.id, e)} aria-label="Favourite">
                {favSet.has(d.id) ? '♥' : '♡'}
              </button>
              <div className="title">{d.title}</div>
              <div className="sub">{d.is_draft && <span className="tag" style={{ marginRight: 4 }}>Draft</span>}{fmtDate(d.updated_at)}</div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty">
          {tab === 'fav' ? 'Tap ♡ on a design to add it to your favourites.' : tab === 'drafts' ? 'No drafts.' : 'No designs yet.'}
          <Link className="btn" to="/studio?new=1">Create a design</Link>
        </div>
      )}
    </div>
  );
}

/** Shade list + per-nail breakdown. Used by customers and stylists. */
export function DesignBreakdown({ d, stock }: { d: DesignData; stock?: Set<string> | null }) {
  const ids = shadesUsed(d);
  return (
    <>
      <div className="card">
        <span className="tag">{SHAPES.find((s) => s.id === d.shape)?.label}</span>{' '}
        <span className="tag">{LENGTHS.find((l) => l.id === d.length)?.label}</span>
        <h3 style={{ marginTop: 12 }}>Polishes used ({ids.length})</h3>
        {ids.map((id) => {
          const s = getShade(id)!;
          if (!s) return null;
          return (
            <div key={id} className="row" style={{ margin: '8px 0' }}>
              <span style={{ width: 22, height: 22, borderRadius: '50%', background: s.hex, flex: '0 0 22px', boxShadow: '0 0 0 1px rgba(0,0,0,.12)' }} />
              <span style={{ flex: 1, fontSize: 13.5 }}>{shadeLabel(s)}</span>
              {stock && (stock.has(id) ? <span className="tag ok">In stock</span> : <span className="tag warn">Not listed</span>)}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function PrintTemplate({ d, title, idLabel }: { d: DesignData; title: string; idLabel: string }) {
  return (
    <div className="card white">
      <p className="print-only"><b>NailCanvas · {title}</b> · {idLabel} · {SHAPES.find((s) => s.id === d.shape)?.label} · {LENGTHS.find((l) => l.id === d.length)?.label}</p>
      <div className="template">
        {d.nails.map((n, i) => (
          <figure key={i}>
            <NailView nail={n} shape={d.shape} length={d.length} width={44} />
            <figcaption>{NAIL_NAMES[i]}<br />{getShade(n.base.shadeId)?.name ?? ''}</figcaption>
          </figure>
        ))}
      </div>
      <p className="print-only small">
        Polishes: {shadesUsed(d).map((id) => (getShade(id) ? shadeLabel(getShade(id)!) : id)).join(' · ')}
      </p>
    </div>
  );
}

export function DesignDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const row = useLoad(() => api.getDesign(id!), [id]);
  const fav = useLoad(() => api.listFavorites('design'), []);
  const [busy, setBusy] = useState(false);
  const isFav = fav.data?.includes(id!) ?? false;

  if (row.loading) return <div className="screen muted">Loading…</div>;
  if (!row.data) return <div className="screen"><div className="error">Design not found.</div><Link to="/designs" className="btn alt">Back to my designs</Link></div>;
  const d = row.data;

  const duplicate = async () => {
    setBusy(true);
    const copy = await api.saveDesign({ title: `${d.title} (copy)`, data: d.data, is_draft: true });
    nav(`/studio/${copy.id}`);
  };
  const remove = async () => {
    if (!confirm(`Delete “${d.title}”? This can’t be undone.`)) return;
    await api.deleteDesign(d.id);
    nav('/designs');
  };
  const toggleFav = async () => {
    fav.setData(isFav ? fav.data!.filter((x) => x !== d.id) : [...(fav.data ?? []), d.id]);
    await api.setFavorite('design', d.id, !isFav);
  };

  return (
    <div className="screen">
      <div className="no-print">
        <Link to="/designs" className="small muted">‹ My designs</Link>
        <div className="row">
          <h1 style={{ flex: 1 }}>{d.title}</h1>
          <button className={`icon-btn`} style={{ fontSize: 20, height: 42, color: isFav ? '#d63863' : undefined }} onClick={toggleFav} aria-label="Favourite">
            {isFav ? '♥' : '♡'}
          </button>
        </div>
        <p className="muted small">{d.is_draft ? 'Draft · ' : ''}Updated {fmtDate(d.updated_at)}</p>
        <HandView design={d.data} width={34} />
        <Link className="btn" to={`/send?design=${d.id}`}>Send to a nail tech</Link>
        <Link className="btn alt" to={`/try-on?design=${d.id}`}>Try it on my hand</Link>
        <div className="btn-row">
          <Link className="btn alt" to={`/studio/${d.id}`}>Edit</Link>
          <button className="btn alt" onClick={duplicate} disabled={busy}>Duplicate</button>
        </div>
        <DesignBreakdown d={d.data} />
        <h2>Print template</h2>
        <p className="muted small">A salon-ready sheet with each nail labelled.</p>
      </div>
      <PrintTemplate d={d.data} title={d.title} idLabel={`NC-${d.id.slice(0, 6).toUpperCase()}`} />
      <div className="no-print">
        <button className="btn alt" onClick={() => print()}>Print / save as PDF</button>
        <button className="btn danger" onClick={remove}>Delete design</button>
      </div>
    </div>
  );
}
