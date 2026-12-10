import { useEffect, useMemo, useState } from 'react';
import { BRANDS, FAMILIES, SHADES, getShade, type Family, type Shade } from '../data/polishes';
import type { Paint } from '../design/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

export interface StockInfo {
  stylistName: string;
  shadeIds: Set<string>;
}

export function PaintChip({ paint, label, onClick }: { paint: Paint; label?: string; onClick?: () => void }) {
  const s = getShade(paint.shadeId);
  return (
    <button className="paintchip" onClick={onClick} type="button">
      <span className="dot" style={{ background: paint.hex }} />
      <span style={{ flex: 1, minWidth: 0 }}>
        {label && <span>{label}</span>}
        <b>{s ? s.name : 'Custom colour'}</b>
        <span>{s ? `${s.brand}${s.code ? ` #${s.code}` : ''}${s.line ? ` · ${s.line}` : ''}` : 'Not a catalogue shade'}</span>
      </span>
      {onClick && <span className="muted" style={{ fontSize: 20 }}>›</span>}
    </button>
  );
}

export function Swatch({ s, on, inStock, onClick }: { s: Shade; on?: boolean; inStock?: boolean; onClick: () => void }) {
  return (
    <button className={`swatch ${on ? 'on' : ''}`} onClick={onClick} title={`${s.brand} ${s.name}`} type="button">
      <div className="bottle" style={{ background: s.hex }} />
      {inStock && <span className="stock">✓</span>}
      {s.name}
      <br />
      <span style={{ fontWeight: 800 }}>{s.brand}</span>
    </button>
  );
}

const RECENT_KEY = 'nailcanvas-recent-shades';
export const recentShades = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
};
const pushRecent = (id: string) => {
  const r = [id, ...recentShades().filter((x) => x !== id)].slice(0, 12);
  localStorage.setItem(RECENT_KEY, JSON.stringify(r));
};

/** Bottom-sheet polish picker: brands, colour families, search, favourites, stylist stock. */
export function PolishPicker({
  value,
  stock,
  title = 'Choose a polish',
  onPick,
  onClose,
}: {
  value?: Paint;
  stock?: StockInfo | null;
  title?: string;
  onPick: (p: Paint) => void;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState<string | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [view, setView] = useState<'all' | 'stock' | 'fav' | 'recent'>(stock?.shadeIds.size ? 'stock' : 'all');
  const [favs, setFavs] = useState<string[]>([]);

  useEffect(() => {
    if (user) api.listFavorites('shade').then(setFavs).catch(() => {});
  }, [user]);

  const list = useMemo(() => {
    let l = SHADES;
    if (view === 'stock' && stock) l = l.filter((s) => stock.shadeIds.has(s.id));
    if (view === 'fav') l = l.filter((s) => favs.includes(s.id));
    if (view === 'recent') {
      const r = recentShades();
      l = r.map((id) => getShade(id)).filter(Boolean) as Shade[];
    }
    if (brand) l = l.filter((s) => s.brand === brand);
    if (family) l = l.filter((s) => s.family === family);
    if (q.trim()) {
      const t = q.trim().toLowerCase();
      l = l.filter((s) => `${s.brand} ${s.name} ${s.code ?? ''} ${s.family}`.toLowerCase().includes(t));
    }
    return l;
  }, [q, brand, family, view, favs, stock]);

  const current = getShade(value?.shadeId);
  const isFav = current ? favs.includes(current.id) : false;

  const pick = (s: Shade) => {
    pushRecent(s.id);
    onPick({ hex: s.hex, shadeId: s.id });
  };

  const toggleFav = async () => {
    if (!current) return;
    const on = !isFav;
    setFavs((f) => (on ? [...f, current.id] : f.filter((x) => x !== current.id)));
    await api.setFavorite('shade', current.id, on).catch(() => {});
  };

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-head">
          <h2 style={{ margin: 0, flex: 1 }}>{title}</h2>
          <button className="btn sm" onClick={onClose}>Done</button>
        </div>
        {current && (
          <div className="row" style={{ marginBottom: 8 }}>
            <div style={{ flex: 1 }}>
              <PaintChip paint={value!} label="Selected" />
            </div>
            {user && (
              <button className={`icon-btn`} onClick={toggleFav} aria-label="Favourite this shade" style={{ height: 52, fontSize: 18, color: isFav ? '#d63863' : undefined }}>
                {isFav ? '♥' : '♡'}
              </button>
            )}
          </div>
        )}
        <input placeholder="Search shade, brand or number…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="tabs">
          {stock && (
            <button className={view === 'stock' ? 'on' : ''} onClick={() => setView('stock')}>
              In stock{stock.shadeIds.size ? ` (${stock.shadeIds.size})` : ''}
            </button>
          )}
          <button className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>All brands</button>
          {user && <button className={view === 'fav' ? 'on' : ''} onClick={() => setView('fav')}>♥ Favourites</button>}
          <button className={view === 'recent' ? 'on' : ''} onClick={() => setView('recent')}>Recent</button>
        </div>
        {view === 'stock' && stock && (
          <p className="small muted" style={{ margin: '4px 2px 8px' }}>
            Shades <b>{stock.stylistName}</b> has marked as in stock. Other shades may need to be ordered.
          </p>
        )}
        <div className="toolbar">
          <button className={`chip ${!brand ? 'on' : ''}`} onClick={() => setBrand(null)}>All</button>
          {BRANDS.map((b) => (
            <button key={b} className={`chip ${brand === b ? 'on' : ''}`} onClick={() => setBrand(brand === b ? null : b)}>
              {b}
            </button>
          ))}
        </div>
        <div className="toolbar" style={{ marginBottom: 10 }}>
          {FAMILIES.map((f) => (
            <button key={f.id} className={`chip ${family === f.id ? 'on' : ''}`} onClick={() => setFamily(family === f.id ? null : f.id)}>
              <span className="dot" style={{ background: f.swatch }} />
              {f.label}
            </button>
          ))}
        </div>
        {list.length ? (
          <div className="swatches">
            {list.map((s) => (
              <Swatch key={s.id} s={s} on={s.id === value?.shadeId} inStock={stock?.shadeIds.has(s.id)} onClick={() => pick(s)} />
            ))}
          </div>
        ) : (
          <div className="empty">
            {view === 'stock' ? 'This stylist hasn’t listed stock matching these filters.' : view === 'fav' ? 'No favourite shades yet — tap ♡ on a shade to save it.' : 'No shades match.'}
          </div>
        )}
        <p className="small muted" style={{ marginTop: 14 }}>
          Colours on screen are close approximations of the real polish.
        </p>
      </div>
    </div>
  );
}
