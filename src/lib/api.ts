import type { DesignData } from '../design/types';

export type Role = 'customer' | 'stylist';

export interface Profile {
  id: string;
  role: Role;
  display_name: string;
  salon_name?: string | null;
  city?: string | null;
  bio?: string | null;
  instagram?: string | null;
  accepts_special_orders: boolean;
  uses_inventory: boolean;
}

export interface DesignRow {
  id: string;
  owner_id: string;
  title: string;
  data: DesignData;
  is_draft: boolean;
  created_at: string;
  updated_at: string;
}

export type SubmissionStatus = 'sent' | 'viewed' | 'accepted' | 'needs_changes' | 'declined';

export interface Submission {
  id: string;
  design_id: string | null;
  customer_id: string;
  stylist_id: string;
  title: string;
  design: DesignData;
  message: string | null;
  appointment_date: string | null;
  status: SubmissionStatus;
  stylist_reply: string | null;
  created_at: string;
  updated_at: string;
  customer_name?: string;
  stylist_name?: string;
  salon_name?: string | null;
}

export type FavKind = 'design' | 'stylist' | 'shade';

export interface SessionUser {
  id: string;
  email: string;
}

export interface Api {
  mode: 'supabase' | 'demo';
  // auth
  currentUser(): Promise<SessionUser | null>;
  /** Sign-in token for calling NailCanvas's own server functions (null in demo mode). */
  accessToken(): Promise<string | null>;
  onAuthChange(cb: () => void): () => void;
  signUp(email: string, password: string, role: Role, displayName: string): Promise<{ needsConfirmation: boolean }>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  // profiles
  myProfile(): Promise<Profile | null>;
  updateProfile(patch: Partial<Omit<Profile, 'id' | 'role'>>): Promise<Profile>;
  listStylists(): Promise<Profile[]>;
  getProfile(id: string): Promise<Profile | null>;
  // designs
  listDesigns(): Promise<DesignRow[]>;
  getDesign(id: string): Promise<DesignRow | null>;
  saveDesign(d: { id?: string; title: string; data: DesignData; is_draft: boolean }): Promise<DesignRow>;
  deleteDesign(id: string): Promise<void>;
  // favorites
  listFavorites(kind: FavKind): Promise<string[]>;
  setFavorite(kind: FavKind, targetId: string, on: boolean): Promise<void>;
  // inventory
  getInventory(stylistId: string): Promise<string[]>;
  setInventory(shadeIds: string[]): Promise<void>;
  // submissions
  sendDesign(s: { design_id: string; stylist_id: string; title: string; design: DesignData; message?: string; appointment_date?: string | null }): Promise<Submission>;
  listSent(): Promise<Submission[]>;
  listInbox(): Promise<Submission[]>;
  getSubmission(id: string): Promise<Submission | null>;
  respond(id: string, status: Exclude<SubmissionStatus, 'sent'>, reply?: string): Promise<void>;
  withdraw(id: string): Promise<void>;
}

import { createSupabaseApi } from './supabaseApi';
import { createDemoApi } from './demoApi';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const api: Api = url && key ? createSupabaseApi(url, key) : createDemoApi();
