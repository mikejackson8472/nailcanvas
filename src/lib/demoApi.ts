// Demo backend: everything lives in this browser's localStorage.
// Used automatically when no Supabase keys are configured, so the app can be
// tried right away. Sign in as a customer to design and send, then sign in as
// a stylist (same browser) to see the inbox.
import type { Api, DesignRow, FavKind, Profile, Submission } from './api';

interface DemoUser {
  id: string;
  email: string;
  password: string;
}
interface DB {
  users: DemoUser[];
  profiles: Profile[];
  designs: DesignRow[];
  favorites: { user_id: string; kind: FavKind; target_id: string }[];
  inventory: { stylist_id: string; shade_id: string }[];
  submissions: Submission[];
}

const KEY = 'nailcanvas-demo-db-v1';
const SESSION = 'nailcanvas-demo-session';
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();

function seed(): DB {
  const stylists: (Profile & { email: string; inv: string[] })[] = [
    {
      id: 'demo-stylist-1', email: 'jasmine@demo.nailcanvas', role: 'stylist', display_name: 'Jasmine Tran',
      salon_name: 'Polished Studio', city: 'Chicago, IL', bio: 'Gel-X, chrome and hand-painted art. 8 years behind the desk.',
      instagram: '@polished.by.jas', accepts_special_orders: true, uses_inventory: true,
      inv: ['dnd-601', 'dnd-867', 'dnd-448', 'dnd-751', 'dnd-752', 'dnd-807', 'dnd-726', 'dnd-563', 'opi-funny-bunny', 'opi-big-apple-red', 'opi-black-onyx', 'opi-russian-navy', 'opi-this-gown-needs-a-crown', 'essie-good-as-gold', 'cnd-cream-puff', 'cnd-wildfire'],
    },
    {
      id: 'demo-stylist-2', email: 'maria@demo.nailcanvas', role: 'stylist', display_name: 'Maria Lopez',
      salon_name: 'Bella Nail Bar', city: 'Naperville, IL', bio: 'Clean-girl minimal sets and classic French. Shellac specialist.',
      instagram: '@bellanailbar', accepts_special_orders: false, uses_inventory: true,
      inv: ['cnd-studio-white', 'cnd-cream-puff', 'cnd-romantique', 'cnd-clearly-pink', 'cnd-negligee', 'cnd-field-fox', 'cnd-cashmere-wrap', 'cnd-wildfire', 'cnd-decadence', 'cnd-black-pool', 'cnd-tinted-love', 'cnd-lobster-roll'],
    },
    {
      id: 'demo-stylist-3', email: 'keisha@demo.nailcanvas', role: 'stylist', display_name: 'Keisha Brooks',
      salon_name: 'Claw Couture', city: 'Evanston, IL', bio: 'Long sets, 3D charms, anything you can dream up. I order shades for you.',
      instagram: '@clawcouture', accepts_special_orders: true, uses_inventory: false, inv: [],
    },
  ];
  return {
    users: stylists.map((s) => ({ id: s.id, email: s.email, password: 'demo1234' })),
    profiles: stylists.map(({ email: _e, inv: _i, ...p }) => p),
    designs: [],
    favorites: [],
    inventory: stylists.flatMap((s) => s.inv.map((shade_id) => ({ stylist_id: s.id, shade_id }))),
    submissions: [],
  };
}

export function createDemoApi(): Api {
  const load = (): DB => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      /* fall through */
    }
    const db = seed();
    localStorage.setItem(KEY, JSON.stringify(db));
    return db;
  };
  const save = (db: DB) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      throw new Error('This browser is out of storage space for the demo. Try removing some saved designs.');
    }
  };
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((f) => f());
  const me = () => {
    const sid = localStorage.getItem(SESSION);
    if (!sid) throw new Error('Please sign in first.');
    return sid;
  };
  const withNames = (db: DB, s: Submission): Submission => {
    const c = db.profiles.find((p) => p.id === s.customer_id);
    const st = db.profiles.find((p) => p.id === s.stylist_id);
    return { ...s, customer_name: c?.display_name, stylist_name: st?.display_name, salon_name: st?.salon_name };
  };
  const wait = () => new Promise((r) => setTimeout(r, 60));

  return {
    mode: 'demo',

    async currentUser() {
      const sid = localStorage.getItem(SESSION);
      if (!sid) return null;
      const u = load().users.find((x) => x.id === sid);
      return u ? { id: u.id, email: u.email } : null;
    },
    async accessToken() {
      return null;
    },
    onAuthChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async signUp(email, password, role, displayName) {
      await wait();
      const db = load();
      const e = email.trim().toLowerCase();
      if (db.users.some((u) => u.email === e)) throw new Error('An account with that email already exists.');
      if (password.length < 6) throw new Error('Password should be at least 6 characters.');
      const uid = id();
      db.users.push({ id: uid, email: e, password });
      db.profiles.push({ id: uid, role, display_name: displayName || e.split('@')[0], accepts_special_orders: true, uses_inventory: false });
      save(db);
      localStorage.setItem(SESSION, uid);
      emit();
      return { needsConfirmation: false };
    },
    async signIn(email, password) {
      await wait();
      const u = load().users.find((x) => x.email === email.trim().toLowerCase() && x.password === password);
      if (!u) throw new Error('Invalid email or password.');
      localStorage.setItem(SESSION, u.id);
      emit();
    },
    async signOut() {
      localStorage.removeItem(SESSION);
      emit();
    },

    async myProfile() {
      const sid = localStorage.getItem(SESSION);
      return sid ? load().profiles.find((p) => p.id === sid) ?? null : null;
    },
    async updateProfile(patch) {
      const db = load();
      const p = db.profiles.find((x) => x.id === me());
      if (!p) throw new Error('Profile not found');
      Object.assign(p, patch);
      save(db);
      return p;
    },
    async listStylists() {
      return load().profiles.filter((p) => p.role === 'stylist').sort((a, b) => a.display_name.localeCompare(b.display_name));
    },
    async getProfile(pid) {
      return load().profiles.find((p) => p.id === pid) ?? null;
    },

    async listDesigns() {
      const uid = me();
      return load().designs.filter((d) => d.owner_id === uid).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    },
    async getDesign(did) {
      const uid = me();
      return load().designs.find((d) => d.id === did && d.owner_id === uid) ?? null;
    },
    async saveDesign(d) {
      const db = load();
      const uid = me();
      let row = d.id ? db.designs.find((x) => x.id === d.id && x.owner_id === uid) : undefined;
      if (row) Object.assign(row, { title: d.title, data: d.data, is_draft: d.is_draft, updated_at: now() });
      else {
        row = { id: id(), owner_id: uid, title: d.title, data: d.data, is_draft: d.is_draft, created_at: now(), updated_at: now() };
        db.designs.push(row);
      }
      save(db);
      return row;
    },
    async deleteDesign(did) {
      const db = load();
      const uid = me();
      db.designs = db.designs.filter((d) => !(d.id === did && d.owner_id === uid));
      db.favorites = db.favorites.filter((f) => !(f.user_id === uid && f.kind === 'design' && f.target_id === did));
      save(db);
    },

    async listFavorites(kind) {
      const uid = me();
      return load().favorites.filter((f) => f.user_id === uid && f.kind === kind).map((f) => f.target_id);
    },
    async setFavorite(kind, target_id, on) {
      const db = load();
      const uid = me();
      db.favorites = db.favorites.filter((f) => !(f.user_id === uid && f.kind === kind && f.target_id === target_id));
      if (on) db.favorites.push({ user_id: uid, kind, target_id });
      save(db);
    },

    async getInventory(sid) {
      return load().inventory.filter((i) => i.stylist_id === sid).map((i) => i.shade_id);
    },
    async setInventory(shadeIds) {
      const db = load();
      const uid = me();
      db.inventory = db.inventory.filter((i) => i.stylist_id !== uid).concat(shadeIds.map((shade_id) => ({ stylist_id: uid, shade_id })));
      save(db);
    },

    async sendDesign(s) {
      await wait();
      const db = load();
      const uid = me();
      if (!db.profiles.some((p) => p.id === s.stylist_id && p.role === 'stylist')) throw new Error('That stylist was not found.');
      const row: Submission = {
        id: id(), design_id: s.design_id, customer_id: uid, stylist_id: s.stylist_id, title: s.title, design: s.design,
        message: s.message || null, appointment_date: s.appointment_date || null, status: 'sent', stylist_reply: null,
        created_at: now(), updated_at: now(),
      };
      db.submissions.push(row);
      save(db);
      return withNames(db, row);
    },
    async listSent() {
      const db = load();
      const uid = me();
      return db.submissions.filter((s) => s.customer_id === uid).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((s) => withNames(db, s));
    },
    async listInbox() {
      const db = load();
      const uid = me();
      return db.submissions.filter((s) => s.stylist_id === uid).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((s) => withNames(db, s));
    },
    async getSubmission(sid) {
      const db = load();
      const uid = me();
      const s = db.submissions.find((x) => x.id === sid && (x.customer_id === uid || x.stylist_id === uid));
      return s ? withNames(db, s) : null;
    },
    async respond(sid, status, reply) {
      const db = load();
      const s = db.submissions.find((x) => x.id === sid && x.stylist_id === me());
      if (!s) throw new Error('Not found');
      if (!(status === 'viewed' && s.status !== 'sent')) s.status = status;
      if (reply != null) s.stylist_reply = reply;
      s.updated_at = now();
      save(db);
    },
    async withdraw(sid) {
      const db = load();
      const uid = me();
      db.submissions = db.submissions.filter((s) => !(s.id === sid && s.customer_id === uid && s.status === 'sent'));
      save(db);
    },
  };
}
