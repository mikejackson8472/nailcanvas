import { createClient } from '@supabase/supabase-js';
import type { Api, DesignRow, Profile, Submission } from './api';

export function createSupabaseApi(url: string, key: string): Api {
  const sb = createClient(url, key);

  const uid = async () => {
    const { data } = await sb.auth.getUser();
    if (!data.user) throw new Error('Please sign in first.');
    return data.user.id;
  };
  const check = <T,>(r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };

  const SUB_SELECT =
    '*, customer:profiles!submissions_customer_id_fkey(display_name), stylist:profiles!submissions_stylist_id_fkey(display_name, salon_name)';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapSub = (r: any): Submission => ({
    ...r,
    customer_name: r.customer?.display_name,
    stylist_name: r.stylist?.display_name,
    salon_name: r.stylist?.salon_name,
  });

  return {
    mode: 'supabase',

    async currentUser() {
      const { data } = await sb.auth.getSession();
      const u = data.session?.user;
      return u ? { id: u.id, email: u.email ?? '' } : null;
    },
    async accessToken() {
      const { data } = await sb.auth.getSession();
      return data.session?.access_token ?? null;
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange(() => cb());
      return () => data.subscription.unsubscribe();
    },
    async signUp(email, password, role, displayName) {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { role, display_name: displayName }, emailRedirectTo: window.location.origin },
      });
      if (error) throw new Error(error.message);
      return { needsConfirmation: !data.session };
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await sb.auth.signOut();
    },

    async myProfile() {
      const { data } = await sb.auth.getUser();
      if (!data.user) return null;
      return check(await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle()) as Profile | null;
    },
    async updateProfile(patch) {
      const id = await uid();
      return check(await sb.from('profiles').update(patch).eq('id', id).select().single()) as Profile;
    },
    async listStylists() {
      return check(await sb.from('profiles').select('*').eq('role', 'stylist').order('display_name')) as Profile[];
    },
    async getProfile(id) {
      return check(await sb.from('profiles').select('*').eq('id', id).maybeSingle()) as Profile | null;
    },

    async listDesigns() {
      const id = await uid();
      return check(await sb.from('designs').select('*').eq('owner_id', id).order('updated_at', { ascending: false })) as DesignRow[];
    },
    async getDesign(id) {
      return check(await sb.from('designs').select('*').eq('id', id).maybeSingle()) as DesignRow | null;
    },
    async saveDesign(d) {
      const owner_id = await uid();
      const row = { title: d.title, data: d.data, is_draft: d.is_draft, updated_at: new Date().toISOString() };
      if (d.id) return check(await sb.from('designs').update(row).eq('id', d.id).select().single()) as DesignRow;
      return check(await sb.from('designs').insert({ ...row, owner_id }).select().single()) as DesignRow;
    },
    async deleteDesign(id) {
      check(await sb.from('designs').delete().eq('id', id));
      const user_id = await uid();
      await sb.from('favorites').delete().match({ user_id, kind: 'design', target_id: id });
    },

    async listFavorites(kind) {
      const user_id = await uid();
      const rows = check(await sb.from('favorites').select('target_id').match({ user_id, kind })) as { target_id: string }[];
      return rows.map((r) => r.target_id);
    },
    async setFavorite(kind, target_id, on) {
      const user_id = await uid();
      if (on) check(await sb.from('favorites').upsert({ user_id, kind, target_id }));
      else check(await sb.from('favorites').delete().match({ user_id, kind, target_id }));
    },

    async getInventory(stylistId) {
      const rows = check(await sb.from('stylist_inventory').select('shade_id').eq('stylist_id', stylistId)) as { shade_id: string }[];
      return rows.map((r) => r.shade_id);
    },
    async setInventory(shadeIds) {
      const stylist_id = await uid();
      check(await sb.from('stylist_inventory').delete().eq('stylist_id', stylist_id));
      if (shadeIds.length) check(await sb.from('stylist_inventory').insert(shadeIds.map((shade_id) => ({ stylist_id, shade_id }))));
    },

    async sendDesign(s) {
      const customer_id = await uid();
      const r = check(
        await sb
          .from('submissions')
          .insert({ ...s, customer_id, message: s.message || null, appointment_date: s.appointment_date || null })
          .select(SUB_SELECT)
          .single(),
      );
      return mapSub(r);
    },
    async listSent() {
      const id = await uid();
      return (check(await sb.from('submissions').select(SUB_SELECT).eq('customer_id', id).order('created_at', { ascending: false })) as unknown[]).map(mapSub);
    },
    async listInbox() {
      const id = await uid();
      return (check(await sb.from('submissions').select(SUB_SELECT).eq('stylist_id', id).order('created_at', { ascending: false })) as unknown[]).map(mapSub);
    },
    async getSubmission(id) {
      const r = check(await sb.from('submissions').select(SUB_SELECT).eq('id', id).maybeSingle());
      return r ? mapSub(r) : null;
    },
    async respond(id, status, reply) {
      check(await sb.rpc('respond_to_submission', { sub_id: id, new_status: status, reply: reply ?? null }));
    },
    async withdraw(id) {
      check(await sb.from('submissions').delete().eq('id', id));
    },
  };
}
