// Vercel serverless function: realistic AI try-on with Google's Gemini image model.
// The Gemini key lives only here (env GEMINI_API_KEY), never in the app.
// Flow: check the Supabase sign-in → claim one of today's try-ons → ask Gemini to repaint the nails → return the image.

export const maxDuration = 60;

const MODEL = process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1';
const GEMINI_URL = process.env.GEMINI_API_URL || 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MAX_B64 = 4_000_000; // ~3 MB per image after base64
const RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9'];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const stripDataUrl = (s: string) => {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(s);
  return m ? { mime: m[1], data: m[2] } : null;
};

/** Finds the first image in an Interactions API response, whichever shape it comes back in. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function findImage(r: any): { data: string; mime: string } | null {
  if (r?.output_image?.data) return { data: r.output_image.data, mime: r.output_image.mime_type || 'image/jpeg' };
  for (const list of [r?.steps, r?.outputs]) {
    if (!Array.isArray(list)) continue;
    for (const step of list) {
      const blocks = Array.isArray(step?.content) ? step.content : [step];
      for (const b of blocks) if (b?.type === 'image' && b?.data) return { data: b.data, mime: b.mime_type || 'image/jpeg' };
    }
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function findText(r: any): string {
  const out: string[] = [];
  for (const list of [r?.steps, r?.outputs]) {
    if (!Array.isArray(list)) continue;
    for (const step of list) for (const b of Array.isArray(step?.content) ? step.content : [step]) if (b?.type === 'text' && b?.text) out.push(b.text);
  }
  return out.join(' ').slice(0, 300);
}

export async function POST(request: Request): Promise<Response> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const sbKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!geminiKey || !sbUrl || !sbKey) {
    // Names only, never values, so the owner can see which Vercel setting is missing.
    const missing = [!geminiKey && 'GEMINI_API_KEY', !sbUrl && 'VITE_SUPABASE_URL', !sbKey && 'VITE_SUPABASE_ANON_KEY'].filter(Boolean).join(', ');
    return json(503, { error: `Realistic try-on is not set up yet (missing in Vercel: ${missing}).` });
  }

  // 1. Who is asking?
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Please sign in to use realistic try-on.' });
  const who = await fetch(`${sbUrl}/auth/v1/user`, { headers: { apikey: sbKey, authorization: `Bearer ${token}` } });
  if (!who.ok) return json(401, { error: 'Your session has expired. Please sign in again.' });

  // 2. Check the input before spending anything.
  let body: { photo?: string; reference?: string; prompt?: string; aspect?: number };
  try {
    body = await request.json();
  } catch {
    return json(400, { error: 'Bad request.' });
  }
  const photo = stripDataUrl(body.photo || '');
  const reference = stripDataUrl(body.reference || '');
  const prompt = (body.prompt || '').slice(0, 6000);
  if (!photo || !reference || !prompt) return json(400, { error: 'Missing photo or design.' });
  if (photo.data.length > MAX_B64 || reference.data.length > MAX_B64) return json(413, { error: 'Photo is too large.' });
  const aspect = Number(body.aspect) || 1;
  const ratio = RATIOS.reduce((best, r) => {
    const [a, b] = r.split(':').map(Number);
    const [ba, bb] = best.split(':').map(Number);
    return Math.abs(Math.log(a / b / aspect)) < Math.abs(Math.log(ba / bb / aspect)) ? r : best;
  }, '1:1');

  // 3. Claim one of today's try-ons (limit enforced in the database).
  const rpc = (fn: string) =>
    fetch(`${sbUrl}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: sbKey, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: '{}',
    });
  const claim = await rpc('claim_tryon');
  if (!claim.ok) return json(500, { error: 'Could not check your try-on allowance.' });
  const remaining = Number(await claim.json());
  if (remaining < 0) return json(429, { error: 'You’ve used all of today’s realistic try-ons. Try again tomorrow.' });

  // 4. Ask Gemini to repaint the nails.
  try {
    const g = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'x-goog-api-key': geminiKey, 'content-type': 'application/json', 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({
        model: MODEL,
        input: [
          { type: 'text', text: prompt },
          { type: 'image', mime_type: photo.mime, data: photo.data },
          { type: 'image', mime_type: reference.mime, data: reference.data },
        ],
        response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: ratio, image_size: '1K' },
      }),
    });
    const r = await g.json().catch(() => null);
    const img = g.ok ? findImage(r) : null;
    if (!img) {
      await rpc('refund_tryon');
      console.error('gemini', g.status, JSON.stringify(r)?.slice(0, 800));
      const why = findText(r) || r?.error?.message || '';
      return json(502, { error: `The AI couldn’t edit this photo${why ? `: ${why}` : '. Try a clearer photo of the back of your hand.'}` });
    }
    return json(200, { image: `data:${img.mime};base64,${img.data}`, remaining });
  } catch (e) {
    await rpc('refund_tryon');
    console.error('gemini fetch failed', e);
    return json(502, { error: 'The AI service didn’t respond. Please try again.' });
  }
}
