# NailCanvas

Design-your-own-nails app for **clients** and **nail techs**.

- **Clients** design a full 10-nail set (shape, length, real polish shades, freehand drawing, ready-made shapes, patterns and themes), save designs and favourites, and send a design to a nail tech they choose from the directory.
- **Nail techs** get listed in the directory, receive client designs with the exact list of polishes used, reply (accept / ask for changes / decline), and can *optionally* mark which polishes they stock so clients see those first.

Installable web app (works on phones and computers; "Add to Home Screen" installs it).

## Features

**Design studio**
- 8 shapes (square, squoval, round, oval, almond, coffin, ballerina, stiletto) × 4 lengths
- Per-nail editing with "apply to this nail / both hands / all 10"
- Polish catalogue of real shades from OPI, Essie, DND, CND, Gelish, Kiara Sky, Sally Hansen and Revlon — search by name, brand, number or colour family; favourite shades; recent shades
- Finishes: glossy, jelly, shimmer, glitter, chrome, matte
- Drawing: freehand, smart line (angle snap), parallel lines, shapes, eraser, opacity, mirror
- 12 ready-made shapes to place, move, size and rotate
- 16 editable patterns (French, V French, half moon, ombré, dots, stripes, chevron, checker, glitter, leopard, marble…)
- 12 starter themes to customise
- Layers (recolour, reorder, delete), undo/redo, copy to other hand / all nails, photo upload
- Print / PDF template with every nail labelled

**Try-on** — preview a design on a photo of your hand (`/try-on`, or "Try it on my hand" in the studio and on a saved design). Hand tracking (Google MediaPipe) runs on the device, so photos are never uploaded. It finds each fingertip, draws the exact nail design there, and has size/position sliders, a left/right swap and save/share. Palm-facing photos are rejected because the nails aren't visible.

**Accounts & sharing** — client and nail-tech logins, saved designs, drafts, favourites (designs, stylists, shades), stylist directory, sending with message + appointment date, stylist inbox and replies.

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

Without Supabase keys the app runs in **demo mode**: everything is saved in your browser. Demo nail-tech account: `jasmine@demo.nailcanvas` / `demo1234` (also `maria@…` and `keisha@…`). Create a client account, design and send a set, then sign in as Jasmine to see it arrive.

## Connecting Supabase (real accounts)

1. Create a free project at [supabase.com](https://supabase.com).
2. In the dashboard open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and run it.
3. In **Project Settings → API**, copy the Project URL and the `anon` public key.
4. Copy `.env.example` to `.env.local` and fill in:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
5. In **Authentication → URL Configuration**, set the Site URL to where the app is hosted.
6. Restart `npm run dev`.

All data access is protected by row-level security: clients only see their own designs; stylists only see designs sent to them.

## Deploying (Vercel)

`vercel.json` is already set up (Vite build, every route served by `index.html`, long-lived caching for hashed assets).

1. On [vercel.com](https://vercel.com) choose **Add New → Project** and import the `nailcanvas` GitHub repo.
2. Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same values as `.env.local`), then **Deploy**.
3. In Supabase, **Authentication → URL Configuration**: set the Site URL to the Vercel address (e.g. `https://nailcanvas.vercel.app`) and add it to Redirect URLs.
4. Every push to `main` redeploys automatically; pull requests get preview links.

On a phone, open the address and use **Share → Add to Home Screen** (iPhone) or **Install app** (Android).

## Realistic AI try-on (Gemini)

The try-on page has two modes:
- **Quick preview** runs on the phone (MediaPipe hand tracking), is free and instant, and the photo never leaves the device.
- **✨ Make it realistic** sends a downsized photo, a reference chart of the design and a nail-by-nail description to Google's Gemini image model (`api/tryon.ts`), which repaints the nails. People see a one-time notice first. Each account gets **10 per day** (change `daily_limit` in `supabase/tryon.sql`); failed attempts are refunded.

Setup:
1. Run `supabase/tryon.sql` once in Supabase → SQL Editor (it's also at the end of `schema.sql`).
2. Create a Gemini API key at https://aistudio.google.com/apikey on a project **with billing enabled** (image output is paid-tier only).
3. In Vercel → Project → Settings → Environment Variables add `GEMINI_API_KEY` (Production and Preview), then redeploy. Optional: `GEMINI_IMAGE_MODEL` to change the model (default `gemini-nano-banana-2.1`).

The key is only read by the server function, never sent to the browser. Realistic try-on needs real accounts, so it's off in demo mode.

## Project layout

```
src/
  data/polishes.ts     polish catalogue (edit to add shades/brands)
  design/              design model, nail renderer, patterns, themes
  lib/                 API (Supabase + demo backend), auth
  pages/               screens
api/tryon.ts           Vercel function for the AI try-on
  components/          nail previews, polish picker, shared bits
supabase/schema.sql    database tables + security rules
```

## Notes

- Polish colours are close on-screen approximations; brands don't publish exact colour values.
- The original single-page prototype is in this repo's git history (before the v2 rebuild).
- Try-on loads its hand-tracking files from jsDelivr and Google's model storage on first use. If you upgrade `@mediapipe/tasks-vision`, also update `MP_VERSION` in `src/pages/TryOn.tsx`.
