import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { HandView } from '../components/Nail';
import { drawTryOn } from '../design/tryon';
import type { DesignData } from '../design/types';
import { api } from '../lib/api';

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
      setStatus('done');
    } catch (err) {
      setStatus('idle');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const save = () => {
    outRef.current?.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `${(title || 'nailcanvas').replace(/[^\w-]+/g, '-')}-try-on.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: title || 'NailCanvas try-on' }).catch(() => {});
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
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
        <canvas ref={outRef} className="tryon-canvas" />
      </div>
      {status === 'loading' && <p className="muted" style={{ textAlign: 'center' }}>Finding your nails…</p>}

      {status === 'done' && (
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
