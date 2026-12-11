import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { HandView, MiniHand, NailView } from '../components/Nail';
import { PaintChip, PolishPicker, type StockInfo } from '../components/PolishPicker';
import { getShade } from '../data/polishes';
import { PATTERNS, STAMPS, THEMES, P } from '../design/presets';
import { drawStampShape, NAIL_W, nailH, renderNail } from '../design/render';
import {
  blankDesign, blankNail, clone, FINISHES, LENGTHS, mirrorIndex, NAIL_NAMES, SHAPES, uid,
  type DesignData, type Layer, type NailDesign, type Paint, type PatternKind, type Pt, type StampKind, type StrokeLayer, type StrokeTool,
} from '../design/types';
import { api, type Profile } from '../lib/api';
import { useAuth } from '../lib/auth';

type Tab = 'polish' | 'draw' | 'stamps' | 'patterns' | 'themes' | 'layers';
type Target = 'one' | 'pair' | 'all';
type PickFor = 'base' | 'draw' | 'stamp' | 'p1' | 'p2' | { layerId: string; which: 1 | 2 };

const WIP_KEY = 'nailcanvas-studio-wip';
const FOR_KEY = 'nailcanvas-designing-for';

const DRAW_TOOLS: { id: StrokeTool; label: string }[] = [
  { id: 'path', label: '✎ Freehand' },
  { id: 'line', label: '／ Smart line' },
  { id: 'parallel', label: '≡ Parallel lines' },
  { id: 'ellipse', label: '◯ Shape' },
  { id: 'erase', label: '⌫ Eraser' },
];

const layerLabel = (l: Layer) => {
  if (l.t === 'pattern') return PATTERNS.find((p) => p.id === l.kind)?.label ?? 'Pattern';
  if (l.t === 'stamp') return STAMPS.find((s) => s.id === l.kind)?.label ?? 'Shape';
  if (l.t === 'image') return 'Photo / artwork';
  return { path: 'Freehand', erase: 'Eraser', line: 'Line', parallel: 'Parallel lines', ellipse: 'Shape' }[l.t];
};

function StampIcon({ kind, color }: { kind: StampKind; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = c.height = 64;
    const x = c.getContext('2d')!;
    x.clearRect(0, 0, 64, 64);
    x.translate(32, 32);
    drawStampShape(x, kind, 40, color);
  }, [kind, color]);
  return <canvas ref={ref} style={{ width: 32, height: 32 }} />;
}

function PatternIcon({ kind, c1, c2, shape }: { kind: PatternKind; c1: Paint; c2?: Paint; shape: DesignData['shape'] }) {
  const n: NailDesign = useMemo(
    () => ({ base: { hex: '#d8c4ca' }, finish: 'creme', layers: [{ id: 'x', t: 'pattern', kind, paint: c1, paint2: c2, scale: 1, opacity: 1, seed: 42 }] }),
    [kind, c1, c2],
  );
  return <NailView nail={n} shape={shape} length="medium" width={30} />;
}

export default function Studio() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { user, profile } = useAuth();

  const [design, setDesign] = useState<DesignData>(blankDesign);
  const [past, setPast] = useState<DesignData[]>([]);
  const [future, setFuture] = useState<DesignData[]>([]);
  const [designId, setDesignId] = useState<string | undefined>(id);
  const [title, setTitle] = useState('My nail set');
  const [loaded, setLoaded] = useState(false);
  const [sel, setSel] = useState(1);
  const [tab, setTab] = useState<Tab>('polish');
  const [target, setTarget] = useState<Target>('one');
  const [showShape, setShowShape] = useState(false);
  const [picker, setPicker] = useState<PickFor | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // drawing
  const [tool, setTool] = useState<StrokeTool>('path');
  const [drawPaint, setDrawPaint] = useState<Paint>(P('opi-black-onyx'));
  const [size, setSize] = useState(4);
  const [opacity, setOpacity] = useState(100);
  const [snap, setSnap] = useState(true);
  const [fill, setFill] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [live, setLive] = useState<Layer | null>(null);
  // stamps
  const [stampKind, setStampKind] = useState<StampKind>('heart');
  const [stampPaint, setStampPaint] = useState<Paint>(P('cnd-wildfire'));
  const [stampSize, setStampSize] = useState(26);
  const [stampRot, setStampRot] = useState(0);
  const [stampMode, setStampMode] = useState<'place' | 'move'>('place');
  // patterns
  const [p1, setP1] = useState<Paint>(P('dnd-448'));
  const [p2, setP2] = useState<Paint>(P('essie-good-as-gold'));
  const [useP2, setUseP2] = useState(false);
  const [pScale, setPScale] = useState(1);

  // designing for a stylist (optional): shows their stock first
  const [stylists, setStylists] = useState<Profile[]>([]);
  const [forId, setForId] = useState<string>(params.get('for') || localStorage.getItem(FOR_KEY) || '');
  const [stock, setStock] = useState<StockInfo | null>(null);

  // ---------- load ----------
  useEffect(() => {
    (async () => {
      if (id) {
        const row = await api.getDesign(id).catch(() => null);
        if (row) {
          setDesign(row.data);
          setTitle(row.title);
          setDesignId(row.id);
        } else setMsg('That design could not be found.');
      } else if (params.get('new')) {
        localStorage.removeItem(WIP_KEY);
      } else {
        try {
          const wip = JSON.parse(localStorage.getItem(WIP_KEY) || 'null');
          if (wip?.design?.v === 2) {
            setDesign(wip.design);
            setTitle(wip.title || 'My nail set');
            setDesignId(wip.designId);
          }
        } catch {
          /* ignore */
        }
      }
      setLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (loaded) localStorage.setItem(WIP_KEY, JSON.stringify({ design, title, designId }));
  }, [design, title, designId, loaded]);

  useEffect(() => {
    if (user) api.listStylists().then(setStylists).catch(() => {});
  }, [user]);

  useEffect(() => {
    localStorage.setItem(FOR_KEY, forId);
    if (!forId) return setStock(null);
    const st = stylists.find((s) => s.id === forId);
    if (!st) return;
    if (!st.uses_inventory) return setStock({ stylistName: st.display_name, shadeIds: new Set() });
    api.getInventory(forId).then((ids) => setStock({ stylistName: st.display_name, shadeIds: new Set(ids) }));
  }, [forId, stylists]);

  // ---------- history ----------
  const commit = (fn: (d: DesignData) => void) => {
    const next = clone(design);
    fn(next);
    setPast((p) => [...p.slice(-59), design]);
    setFuture([]);
    setDesign(next);
  };
  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [design, ...f]);
    setDesign(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, design]);
    setDesign(future[0]);
    setFuture((f) => f.slice(1));
  };

  const targets = (): number[] => (target === 'all' ? [...Array(10).keys()] : target === 'pair' ? [sel, mirrorIndex(sel)] : [sel]);
  const multi = target === 'all' ? [...Array(10).keys()] : target === 'pair' ? [sel, mirrorIndex(sel)] : [sel];

  // ---------- stage ----------
  const H = nailH(design.length);
  const stageW = Math.min(170, Math.floor((300 * NAIL_W) / H));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nail = design.nails[sel];

  const drawStage = useCallback(() => {
    if (canvasRef.current) renderNail(canvasRef.current, nail, design.shape, design.length, { width: stageW, extra: live });
  }, [nail, design.shape, design.length, stageW, live]);
  useEffect(drawStage, [drawStage]);
  useEffect(() => {
    window.addEventListener('nc:img', drawStage);
    return () => window.removeEventListener('nc:img', drawStage);
  }, [drawStage]);

  const toPt = (e: RPE): Pt => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const drag = useRef<{ layerId: string; base: DesignData; dx: number; dy: number } | null>(null);
  const liveRef = useRef<StrokeLayer | null>(null);

  const onDown = (e: RPE<HTMLCanvasElement>) => {
    const p = toPt(e);
    if (tab === 'draw') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const l: StrokeLayer = { id: uid(), t: tool, paint: drawPaint, size, opacity: opacity / 100, pts: [p], fill: tool === 'ellipse' ? fill : undefined, mirror: mirror || undefined };
      liveRef.current = l;
      setLive(l);
    } else if (tab === 'stamps') {
      if (stampMode === 'place') {
        commit((d) => {
          d.nails[sel].layers.push({ id: uid(), t: 'stamp', kind: stampKind, paint: stampPaint, at: p, size: stampSize, rot: stampRot, opacity: 1 });
        });
      } else {
        const hit = [...nail.layers].reverse().find(
          (l) => l.t === 'stamp' && Math.abs((l.at[0] - p[0]) * NAIL_W) < l.size * 0.6 && Math.abs((l.at[1] - p[1]) * H) < l.size * 0.6,
        );
        if (hit && hit.t === 'stamp') {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { layerId: hit.id, base: design, dx: hit.at[0] - p[0], dy: hit.at[1] - p[1] };
        }
      }
    }
  };
  const onMove = (e: RPE<HTMLCanvasElement>) => {
    const p = toPt(e);
    if (liveRef.current) {
      const l = liveRef.current;
      const last = l.pts[l.pts.length - 1];
      if (Math.hypot(p[0] - last[0], (p[1] - last[1]) * (H / NAIL_W)) < 0.006) return;
      const next = { ...l, pts: l.t === 'path' || l.t === 'erase' ? [...l.pts, p] : [l.pts[0], p] };
      liveRef.current = next;
      setLive(next);
    } else if (drag.current) {
      const { layerId, dx, dy } = drag.current;
      setDesign((d) => {
        const n = clone(d);
        const l = n.nails[sel].layers.find((x) => x.id === layerId);
        if (l && l.t === 'stamp') l.at = [p[0] + dx, p[1] + dy];
        return n;
      });
    }
  };
  const onUp = () => {
    if (liveRef.current) {
      const l = liveRef.current;
      liveRef.current = null;
      setLive(null);
      if (l.t === 'line' && snap && l.pts.length > 1) {
        const [A, Z] = [l.pts[0], l.pts[l.pts.length - 1]];
        const dx = (Z[0] - A[0]) * NAIL_W;
        const dy = (Z[1] - A[1]) * H;
        const d = Math.hypot(dx, dy);
        const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        l.pts = [A, [A[0] + (Math.cos(a) * d) / NAIL_W, A[1] + (Math.sin(a) * d) / H]];
      }
      if (l.t !== 'path' && l.t !== 'erase' && l.pts.length < 2) return;
      commit((d) => {
        d.nails[sel].layers.push(l);
      });
    } else if (drag.current) {
      const base = drag.current.base;
      drag.current = null;
      setPast((p) => [...p.slice(-59), base]);
      setFuture([]);
    }
  };

  // ---------- actions ----------
  const setBase = (paint: Paint) => commit((d) => targets().forEach((i) => (d.nails[i].base = { ...paint })));
  const setFinish = (f: NailDesign['finish']) => commit((d) => targets().forEach((i) => (d.nails[i].finish = f)));
  const addPattern = (kind: PatternKind) =>
    commit((d) =>
      targets().forEach((i) =>
        d.nails[i].layers.push({ id: uid(), t: 'pattern', kind, paint: p1, paint2: useP2 || kind === 'ombre' ? p2 : undefined, scale: pScale, opacity: 1, seed: Math.floor(Math.random() * 1e6) }),
      ),
    );
  const applyTheme = (t: (typeof THEMES)[number]) => {
    const has = design.nails.some((n) => n.layers.length);
    if (has && !confirm(`Replace your current set with “${t.label}”? You can undo this.`)) return;
    commit((d) => {
      d.nails = t.build();
    });
    setTab('polish');
  };
  const copyFrom = (from: number) => commit((d) => (d.nails[sel] = clone(d.nails[from])));
  const copyTo = (to: number[]) => commit((d) => to.forEach((i) => i !== sel && (d.nails[i] = clone(d.nails[sel]))));
  const resetNail = () => commit((d) => (d.nails[sel] = blankNail(d.nails[sel].base)));
  const delLayer = (lid: string) => commit((d) => (d.nails[sel].layers = d.nails[sel].layers.filter((l) => l.id !== lid)));
  const moveLayer = (lid: string, dir: 1 | -1) =>
    commit((d) => {
      const ls = d.nails[sel].layers;
      const i = ls.findIndex((l) => l.id === lid);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= ls.length) return;
      [ls[i], ls[j]] = [ls[j], ls[i]];
    });

  const onImage = (f?: File) => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const s = Math.min(1, 360 / Math.max(img.width, img.height));
      c.width = img.width * s;
      c.height = img.height * s;
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const src = c.toDataURL('image/jpeg', 0.82);
      commit((d) => d.nails[sel].layers.push({ id: uid(), t: 'image', src, opacity: 1 }));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };

  const onPicked = (p: Paint) => {
    const w = picker;
    if (w === 'base') setBase(p);
    else if (w === 'draw') setDrawPaint(p);
    else if (w === 'stamp') setStampPaint(p);
    else if (w === 'p1') setP1(p);
    else if (w === 'p2') setP2(p);
    else if (w && typeof w === 'object')
      commit((d) => {
        const l = d.nails[sel].layers.find((x) => x.id === w.layerId);
        if (!l || !('paint' in l)) return;
        if (w.which === 2 && l.t === 'pattern') l.paint2 = p;
        else l.paint = p;
      });
    setPicker(null);
  };

  const save = async (finish: boolean) => {
    if (!user) return nav('/login?next=/studio');
    setSaving(true);
    setMsg(null);
    try {
      const row = await api.saveDesign({ id: designId, title: title.trim() || 'My nail set', data: design, is_draft: !finish });
      setDesignId(row.id);
      if (finish) {
        localStorage.removeItem(WIP_KEY);
        nav(`/designs/${row.id}`);
      } else setMsg('Draft saved ✓');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const themePreviews = useMemo(
    () => THEMES.map((t) => ({ t, d: { ...design, nails: t.build() } as DesignData })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [design.shape, design.length],
  );

  const pickerValue: Paint | undefined =
    picker === 'base' ? nail.base : picker === 'draw' ? drawPaint : picker === 'stamp' ? stampPaint : picker === 'p1' ? p1 : picker === 'p2' ? p2 :
    picker && typeof picker === 'object'
      ? (() => {
          const l = nail.layers.find((x) => x.id === picker.layerId);
          return l && 'paint' in l ? (picker.which === 2 && l.t === 'pattern' ? l.paint2 : l.paint) : undefined;
        })()
      : undefined;

  const TargetPicker = (
    <div className="row small" style={{ margin: '8px 0', gap: 6 }}>
      <span className="muted" style={{ flex: '0 0 auto', fontWeight: 700 }}>Apply to</span>
      {([['one', 'This nail'], ['pair', 'Both hands'], ['all', 'All 10']] as [Target, string][]).map(([k, l]) => (
        <button key={k} className={`chip ${target === k ? 'on' : ''}`} onClick={() => setTarget(k)}>{l}</button>
      ))}
    </div>
  );

  if (!loaded) return <div className="screen muted">Loading…</div>;

  return (
    <div className="screen" style={{ paddingTop: 14 }}>
      <div className="row">
        <input aria-label="Design name" value={title} onChange={(e) => setTitle(e.target.value)} style={{ fontWeight: 800, fontSize: 17 }} />
        <button className="btn sm alt" onClick={() => nav('/studio?new=1')} title="Start a new set" style={{ height: 46 }}>New</button>
      </div>

      <button className="card white row" style={{ width: '100%', margin: '10px 0 0', textAlign: 'left', border: '1px solid var(--line)' }} onClick={() => setShowShape(!showShape)}>
        <span style={{ flex: 1 }}>
          <b>{SHAPES.find((s) => s.id === design.shape)?.label}</b> · {LENGTHS.find((l) => l.id === design.length)?.label}
          <span className="muted small"> — shape & length for the whole set</span>
        </span>
        <span>{showShape ? '▴' : '▾'}</span>
      </button>
      {showShape && (
        <div className="card">
          <div className="grid4">
            {SHAPES.map((s) => (
              <button key={s.id} className={`option ${design.shape === s.id ? 'selected' : ''}`} onClick={() => commit((d) => (d.shape = s.id))}>
                <NailView nail={blankNail({ hex: '#f2cfd0' })} shape={s.id} length="medium" width={22} />
                <div style={{ marginTop: 4 }}>{s.label}</div>
              </button>
            ))}
          </div>
          <div className="grid4" style={{ marginTop: 8 }}>
            {LENGTHS.map((l) => (
              <button key={l.id} className={`option ${design.length === l.id ? 'selected' : ''}`} onClick={() => commit((d) => (d.length = l.id))}>{l.label}</button>
            ))}
          </div>
        </div>
      )}

      {user && profile?.role === 'customer' && (
        <label className="field small" style={{ marginBottom: 0 }}>
          Designing for
          <select value={forId} onChange={(e) => setForId(e.target.value)}>
            <option value="">Any stylist (all brands)</option>
            {stylists.map((s) => (
              <option key={s.id} value={s.id}>{s.display_name}{s.salon_name ? ` · ${s.salon_name}` : ''}</option>
            ))}
          </select>
        </label>
      )}

      <HandView design={design} selected={sel} multi={multi} onSelect={setSel} />
      <p className="muted small" style={{ textAlign: 'center', margin: '-4px 0 8px' }}>
        Editing <b>{NAIL_NAMES[sel]}</b> — tap a nail above to switch
      </p>

      <div className="stage">
        <canvas
          ref={canvasRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ cursor: tab === 'draw' ? 'crosshair' : tab === 'stamps' ? (stampMode === 'move' ? 'grab' : 'copy') : 'default' }}
        />
        <div className="hint">
          {tab === 'draw' ? 'Draw on the nail' : tab === 'stamps' ? (stampMode === 'place' ? 'Tap the nail to place' : 'Drag a shape to move it') : ''}
        </div>
      </div>

      <div className="row" style={{ marginTop: 8, gap: 6 }}>
        <button className="icon-btn" onClick={undo} disabled={!past.length} aria-label="Undo">↶</button>
        <button className="icon-btn" onClick={redo} disabled={!future.length} aria-label="Redo">↷</button>
        <span className="spacer" />
        <button className="icon-btn" onClick={() => copyFrom((sel + 9) % 10)} title="Copy previous nail">Copy prev</button>
        <button className="icon-btn" onClick={() => copyTo([mirrorIndex(sel)])} title="Copy to the same finger on the other hand">⇄ Other hand</button>
        <button className="icon-btn" onClick={() => copyTo([...Array(10).keys()])} title="Copy this nail to all nails">To all</button>
      </div>

      <div className="tabs" role="tablist">
        {([['polish', 'Polish'], ['draw', 'Draw'], ['stamps', 'Shapes'], ['patterns', 'Patterns'], ['themes', 'Themes'], ['layers', `Layers${nail.layers.length ? ` ${nail.layers.length}` : ''}`]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} role="tab" aria-selected={tab === k}>{l}</button>
        ))}
      </div>

      {tab === 'polish' && (
        <div className="card">
          <PaintChip paint={nail.base} label="Base polish" onClick={() => setPicker('base')} />
          {stock && nail.base.shadeId && stock.shadeIds.size > 0 && (
            <p className="small" style={{ margin: '8px 2px 0' }}>
              {stock.shadeIds.has(nail.base.shadeId) ? <span className="tag ok">In stock at {stock.stylistName}</span> : <span className="tag warn">Not in {stock.stylistName}’s listed stock</span>}
            </p>
          )}
          <h3 style={{ marginTop: 14 }}>Finish</h3>
          <div className="toolbar">
            {FINISHES.map((f) => (
              <button key={f.id} className={`chip ${nail.finish === f.id ? 'on' : ''}`} onClick={() => setFinish(f.id)}>{f.label}</button>
            ))}
          </div>
          {TargetPicker}
          <button className="btn alt" onClick={() => commit((d) => d.nails.forEach((n) => ((n.base = { ...nail.base }), (n.finish = nail.finish))))}>
            Use this polish on all 10 nails
          </button>
        </div>
      )}

      {tab === 'draw' && (
        <div className="card">
          <div className="toolbar">
            {DRAW_TOOLS.map((t) => (
              <button key={t.id} className={`chip ${tool === t.id ? 'on' : ''}`} onClick={() => setTool(t.id)}>{t.label}</button>
            ))}
          </div>
          {tool !== 'erase' && <div style={{ marginTop: 8 }}><PaintChip paint={drawPaint} label="Brush colour" onClick={() => setPicker('draw')} /></div>}
          <label className="field">Size <span className="muted">{size}</span>
            <input type="range" min={1} max={24} value={size} onChange={(e) => setSize(+e.target.value)} />
          </label>
          {tool !== 'erase' && (
            <label className="field">Opacity <span className="muted">{opacity}%</span>
              <input type="range" min={10} max={100} value={opacity} onChange={(e) => setOpacity(+e.target.value)} />
            </label>
          )}
          <div className="row wrap small" style={{ gap: 14, fontWeight: 700 }}>
            {tool === 'line' && <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Angle snap</label>}
            {tool === 'ellipse' && <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} /> Fill shape</label>}
            <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> Mirror left/right</label>
          </div>
          <label className="btn alt" style={{ cursor: 'pointer' }}>
            📷 Add a photo or artwork to this nail
            <input type="file" accept="image/*" hidden onChange={(e) => onImage(e.target.files?.[0])} />
          </label>
        </div>
      )}

      {tab === 'stamps' && (
        <div className="card">
          <div className="tabs" style={{ marginTop: 0 }}>
            <button className={stampMode === 'place' ? 'on' : ''} onClick={() => setStampMode('place')}>Tap to place</button>
            <button className={stampMode === 'move' ? 'on' : ''} onClick={() => setStampMode('move')}>Move shapes</button>
          </div>
          <div className="grid4">
            {STAMPS.map((s) => (
              <button key={s.id} className={`option ${stampKind === s.id ? 'selected' : ''}`} onClick={() => { setStampKind(s.id); setStampMode('place'); }} style={{ padding: 6 }}>
                <StampIcon kind={s.id} color={stampPaint.hex} />
                <div className="small">{s.label}</div>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 10 }}><PaintChip paint={stampPaint} label="Shape colour" onClick={() => setPicker('stamp')} /></div>
          <label className="field">Size <span className="muted">{stampSize}</span>
            <input type="range" min={6} max={80} value={stampSize} onChange={(e) => setStampSize(+e.target.value)} />
          </label>
          <label className="field">Rotation <span className="muted">{stampRot}°</span>
            <input type="range" min={-180} max={180} value={stampRot} onChange={(e) => setStampRot(+e.target.value)} />
          </label>
        </div>
      )}

      {tab === 'patterns' && (
        <div className="card">
          <div className="grid">
            <PaintChip paint={p1} label="Colour 1" onClick={() => setPicker('p1')} />
            <div>
              <PaintChip paint={p2} label="Colour 2" onClick={() => setPicker('p2')} />
              <label className="row small" style={{ gap: 6, marginTop: 6, fontWeight: 700 }}>
                <input type="checkbox" checked={useP2} onChange={(e) => setUseP2(e.target.checked)} /> Use 2nd colour
              </label>
            </div>
          </div>
          <label className="field">Pattern size <span className="muted">{Math.round(pScale * 100)}%</span>
            <input type="range" min={0.5} max={2} step={0.1} value={pScale} onChange={(e) => setPScale(+e.target.value)} />
          </label>
          {TargetPicker}
          <div className="grid4">
            {PATTERNS.map((p) => (
              <button key={p.id} className="option" onClick={() => addPattern(p.id)} style={{ padding: 6 }}>
                <PatternIcon kind={p.id} c1={p1} c2={useP2 || p.id === 'ombre' ? p2 : undefined} shape={design.shape} />
                <div className="small">{p.label}</div>
              </button>
            ))}
          </div>
          <p className="small muted">Patterns are added on top of the polish. Change their colours or remove them under Layers.</p>
        </div>
      )}

      {tab === 'themes' && (
        <div>
          <p className="muted small">Start from a ready-made set, then change anything you like.</p>
          <div className="grid">
            {themePreviews.map(({ t, d }) => (
              <button key={t.id} className="tile" onClick={() => applyTheme(t)}>
                <MiniHand design={d} />
                <div className="title">{t.label}</div>
                <div className="sub">{t.blurb}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'layers' && (
        <div className="card">
          {nail.layers.length === 0 && <div className="empty">No art on this nail yet. Use Draw, Shapes or Patterns.</div>}
          {[...nail.layers].reverse().map((l, ri) => {
            const i = nail.layers.length - 1 - ri;
            return (
              <div className="layer" key={l.id}>
                {'paint' in l && l.t !== 'erase' ? (
                  <button className="icon-btn" style={{ background: l.paint.hex, minWidth: 30, height: 30 }} onClick={() => setPicker({ layerId: l.id, which: 1 })} aria-label="Change colour" />
                ) : (
                  <span className="icon-btn" style={{ minWidth: 30, height: 30, display: 'grid', placeItems: 'center' }}>{l.t === 'image' ? '🖼' : '⌫'}</span>
                )}
                {l.t === 'pattern' && l.paint2 && (
                  <button className="icon-btn" style={{ background: l.paint2.hex, minWidth: 30, height: 30 }} onClick={() => setPicker({ layerId: l.id, which: 2 })} aria-label="Change second colour" />
                )}
                <span className="grow">
                  {layerLabel(l)}
                  {'paint' in l && l.t !== 'erase' && <span className="muted small"> · {getShade(l.paint.shadeId)?.name ?? 'custom'}</span>}
                </span>
                <button className="icon-btn" onClick={() => moveLayer(l.id, 1)} disabled={i === nail.layers.length - 1} aria-label="Move up">↑</button>
                <button className="icon-btn" onClick={() => moveLayer(l.id, -1)} disabled={i === 0} aria-label="Move down">↓</button>
                <button className="icon-btn" onClick={() => delLayer(l.id)} aria-label="Delete layer">✕</button>
              </div>
            );
          })}
          <button className="btn danger" onClick={resetNail} disabled={!nail.layers.length}>Clear all art on this nail</button>
        </div>
      )}

      {msg && <div className={msg.endsWith('✓') ? 'notice' : 'error'}>{msg}</div>}
      <div className="btn-row" style={{ marginTop: 6 }}>
        <button className="btn alt" onClick={() => save(false)} disabled={saving}>Save draft</button>
        <button className="btn" onClick={() => save(true)} disabled={saving}>{saving ? 'Saving…' : 'Save & finish'}</button>
      </div>
      <Link className="btn alt" to="/try-on">Try it on my hand</Link>
      {!user && <p className="small muted" style={{ textAlign: 'center' }}>You’ll be asked to sign in to save. Your work is kept on this device meanwhile.</p>}

      {picker && <PolishPicker value={pickerValue} stock={stock} onPick={onPicked} onClose={() => setPicker(null)} />}
    </div>
  );
}
