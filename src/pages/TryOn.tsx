import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { HandView } from '../components/Nail';
import { referenceChart, tryOnPrompt } from '../design/describe';
import { drawTryOn } from '../design/tryon';
import type { DesignData } from '../design/types';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

const AI_CONSENT_KEY = 'nailcanvas-ai-tryon-consent';
const AI_MAX_SIDE = 1024;

interface AiState {
  status: 'idle' | 'working' | 'done';
  image?: string;
  remaining?: number;
  error?: string;
}

// Hand tracking runs entirely on the device: the photo is never uploaded.
const MP_VERSION = '1.3.0'; // keep in step with @mediapipe/tasks-vision in package.json
const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const WIP_KEY = 'nailcanvas-studio-wip'; // same key as the Studio's work in progress
const MAX_SIDE = 1600;

let landmarkerPromise: Promise<HandLandmarker> | null = null;
function getLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks(WASM_BASE);
      const make = (delegate: 'GPU' | 'CPU') =>
        HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL_URL, delegate }, runningMode: 'IMAGE', numHands: 2 });
      return make('GPU').catch(() => make('CPU'));
    })();
    landmarkerPromise.catch(() => (landmarkerPromise = null));
  }
  return landmarkerPromise;
}

interface Hand {
  pts: NormalizedLandmark[];
  left: boolean; // the person's left hand
}

/** True when the back of the hand (where the nails are) faces the camera. */
function showsBack(pts: NormalizedLandmark[], left: boolean) {
  const [w, i, k] = [pts[0], pts[5], pts[17]];
  const cross = (i.x - w.x) * (k.y - w.y) - (i.y - w.y) * (k.x - w.x);
  return left ? cross < 0 : cross > 0;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('That photo could not be opened. Try a JPEG or PNG.'));
    img.src = URL.createObjectURL(file);
  });
}

export default function TryOn() {
  const [params] = useSearchParams();
  const designId = params.get('design');
  const [design, setDesign] = useState<DesignData | null>(null);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [error, setError] = useState('');
  const [hands, setHands] = useState<Hand[]>([]);
  const [size, setSize] = useState(1);
  const [shift, setShift] = useState(0);
  const [swap, setSwap] = useState(false);
  const [ai, setAi] = useState<AiState>({ status: 'idle' });
  const [showAi, setShowAi] = useState(true);
  const { user } = useAuth();
  const nav = useNavigate();
  const photoRef = useRef<HTMLCanvasElement | null>(null);
  const outRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    (async () => {
      if (designId) {
        const row = await api.getDesign(designId).catch(() => null);
        if (row) {
          setDesign(row.data);
          setTitle(row.title);
        } else setError('That design could not be found.');
        return;
      }
      try {
        const wip = JSON.parse(localStorage.getItem(WIP_KEY) || 'null');
        if (wip?.design?.v === 2) {
          setDesign(wip.design);
          setTitle(wip.title || 'My nail set');
        }
      } catch {
        /* ignore */
      }
    })();
  }, [designId]);

  // Start downloading the hand model as soon as the page opens.
  useEffect(() => {
    getLandmarker().catch(() => {});
  }, []);

  useEffect(() => {
    if (status === 'done' && design && photoRef.current && outRef.current) drawTryOn(outRef.current, photoRef.current, hands, design, { size, shift, swap });
  }, [status, design, hands, size, shift, swap]);

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setStatus('loading');
    try {
      const img = await loadImage(file);
      const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      const lm = await getLandmarker().catch(() => {
        throw new Error('The hand tracker could not load. Check your connection and try again.');
      });
      const res = lm.detect(c);
      const all = res.landmarks.map((pts, i) => ({ pts, left: res.handedness[i]?.[0]?.categoryName === 'Left' }));
      const found = all.filter((h) => showsBack(h.pts, h.left));
      if (!found.length) {
        setStatus('idle');
        setError(
          all.length
            ? 'That photo shows your palm. Turn your hand so the back of it, with your nails, faces the camera.'
            : 'No hand found. Use a well-lit photo of the back of your hand with fingers spread.',
        );
        return;
      }
      photoRef.current = c;
      setHands(found);
      setSize(1);
      setShift(0);
      setSwap(false);
      setAi({ status: 'idle' });
      setStatus('done');
    } catch (err) {
      setStatus('idle');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const makeRealistic = async () => {
    if (!design || !photoRef.current) return;
    if (api.mode === 'demo') return setAi({ status: 'idle', error: 'Realistic try-on works on the live app with real accounts, not in demo mode.' });
    if (!user) return nav(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    if (!localStorage.getItem(AI_CONSENT_KEY)) {
      const ok = confirm(
        'To make it realistic, this photo is sent to Google’s Gemini AI, which repaints your nails. NailCanvas doesn’t keep the photo. Continue?',
      );
      if (!ok) return;
      localStorage.setItem(AI_CONSENT_KEY, '1');
    }
    setAi({ status: 'working' });
    try {
      const src = photoRef.current;
      const k = Math.min(1, AI_MAX_SIDE / Math.max(src.width, src.height));
      const c = document.createElement('canvas');
      c.width = Math.round(src.width * k);
      c.height = Math.round(src.height * k);
      c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
      const info = hands.map((h) => ({ left: swap ? !h.left : h.left, thumbOnLeftOfPhoto: h.pts[4].x < h.pts[20].x }));
      const token = await api.accessToken();
      const res = await fetch('/api/tryon', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token ?? ''}` },
        body: JSON.stringify({
          photo: c.toDataURL('image/jpeg', 0.86),
          reference: referenceChart(design, info),
          prompt: tryOnPrompt(design, info),
          aspect: c.width / c.height,
        }),
      });
      const out = await res.json().catch(() => ({ error: `The AI try-on failed (error ${res.status}).` }));
      if (!res.ok || !out.image) throw new Error(out.error || 'The AI try-on failed.');
      setAi({ status: 'done', image: out.image, remaining: out.remaining });
      setShowAi(true);
    } catch (e) {
      setAi({ status: 'idle', error: e instanceof Error ? e.message : String(e) });
    }
  };

  const save = async () => {
    if (ai.image && showAi) {
      const blob = await (await fetch(ai.image)).blob();
      return shareBlob(blob);
    }
    outRef.current?.toBlob((blob) => blob && shareBlob(blob), 'image/png');
  };

  const shareBlob = async (blob: Blob) => {
    {
      const ext = blob.type === 'image/jpeg' ? 'jpg' : 'png';
      const file = new File([blob], `${(title || 'nailcanvas').replace(/[^\w-]+/g, '-')}-try-on.${ext}`, { type: blob.type || 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: title || 'NailCanvas try-on' }).catch(() => {});
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  };

  const back = designId ? `/designs/${designId}` : '/studio';

  if (!design)
    return (
      <div className="screen">
        <h1>Try on</h1>
        {error ? <div className="error">{error}</div> : <p className="muted">Design a set first, then try it on a photo of your hand.</p>}
        <Link to="/studio" className="btn">Open the design studio</Link>
      </div>
    );

  return (
    <div className="screen">
      <Link to={back} className="small muted">‹ Back</Link>
      <h1>Try on{title ? `: ${title}` : ''}</h1>
      <HandView design={design} width={26} />

      {status !== 'done' && (
        <p className="muted small">
          Take or choose a photo of the <b>back of your hand</b>, fingers spread, in good light. Two hands in one photo works too. The photo stays on
          this device.
        </p>
      )}

      {error && <div className="error">{error}</div>}

      <div className="tryon-stage" hidden={status !== 'done'}>
        <canvas ref={outRef} className="tryon-canvas" style={ai.image && showAi ? { display: 'none' } : undefined} />
        {ai.image && showAi && <img src={ai.image} className="tryon-canvas" alt="Your hand wearing this design (AI)" />}
        {ai.status === 'working' && <div className="tryon-working">✨ Painting your nails… this takes about 15 seconds</div>}
      </div>
      {ai.image && status === 'done' && (
        <div className="tabs">
          <button className={showAi ? 'on' : ''} onClick={() => setShowAi(true)}>✨ Realistic</button>
          <button className={!showAi ? 'on' : ''} onClick={() => setShowAi(false)}>Quick preview</button>
        </div>
      )}
      {status === 'done' && ai.status !== 'done' && (
        <button className="btn" onClick={makeRealistic} disabled={ai.status === 'working'}>
          {ai.status === 'working' ? 'Working…' : '✨ Make it realistic'}
        </button>
      )}
      {ai.error && <div className="error">{ai.error}</div>}
      {ai.status === 'done' && ai.remaining != null && (
        <p className="small muted" style={{ textAlign: 'center' }}>AI-generated preview · {ai.remaining} realistic try-on{ai.remaining === 1 ? '' : 's'} left today</p>
      )}
      {status === 'loading' && <p className="muted" style={{ textAlign: 'center' }}>Finding your nails…</p>}

      {status === 'done' && !(ai.image && showAi) && (
        <div className="card white">
          <label className="small"><b>Nail size</b>
            <input type="range" min={0.6} max={1.6} step={0.02} value={size} onChange={(e) => setSize(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <label className="small"><b>Position</b> <span className="muted">(toward cuticle ↔ toward tip)</span>
            <input type="range" min={-0.6} max={0.6} step={0.02} value={shift} onChange={(e) => setShift(+e.target.value)} style={{ width: '100%' }} />
          </label>
          <button className="btn sm alt" onClick={() => setSwap(!swap)}>Wrong hand? Swap left/right designs</button>
        </div>
      )}

      <div className="btn-row">
        <label className="btn" style={{ cursor: 'pointer' }}>
          {status === 'done' ? 'New photo' : 'Take photo'}
          <input type="file" accept="image/*" capture="environment" onChange={onPhoto} hidden />
        </label>
        <label className="btn alt" style={{ cursor: 'pointer' }}>
          Choose photo
          <input type="file" accept="image/*" onChange={onPhoto} hidden />
        </label>
      </div>
      {status === 'done' && <button className="btn alt" onClick={save}>Save / share image</button>}
    </div>
  );
}
