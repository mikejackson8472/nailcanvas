-- NailCanvas database schema for Supabase.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Safe to re-run: uses IF NOT EXISTS / OR REPLACE where possible.

-- ============ PROFILES ============
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('customer', 'stylist')),
  display_name text not null default '',
  salon_name text,
  city text,
  bio text,
  instagram text,
  accepts_special_orders boolean not null default true,
  uses_inventory boolean not null default false,
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up.
-- The sign-up form passes role and display_name as user metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    case when new.raw_user_meta_data->>'role' = 'stylist' then 'stylist' else 'customer' end,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nobody can change their own role after sign-up.
create or replace function public.lock_profile_role()
returns trigger language plpgsql as $$
begin
  new.role := old.role;
  return new;
end $$;
drop trigger if exists profiles_lock_role on public.profiles;
create trigger profiles_lock_role before update on public.profiles
  for each row execute function public.lock_profile_role();

-- ============ DESIGNS ============
create table if not exists public.designs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'Untitled set',
  data jsonb not null,
  is_draft boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists designs_owner_idx on public.designs (owner_id, updated_at desc);

-- ============ FAVORITES (designs, stylists, polish shades) ============
create table if not exists public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('design', 'stylist', 'shade')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, target_id)
);

-- ============ STYLIST INVENTORY (optional per stylist) ============
create table if not exists public.stylist_inventory (
  stylist_id uuid not null references public.profiles (id) on delete cascade,
  shade_id text not null,
  primary key (stylist_id, shade_id)
);

-- ============ SUBMISSIONS (customer sends a design to a stylist) ============
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  design_id uuid references public.designs (id) on delete set null,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  stylist_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  design jsonb not null, -- snapshot at send time, so later edits don't change what the stylist received
  message text,
  appointment_date date,
  status text not null default 'sent'
    check (status in ('sent', 'viewed', 'accepted', 'needs_changes', 'declined')),
  stylist_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists submissions_stylist_idx on public.submissions (stylist_id, created_at desc);
create index if not exists submissions_customer_idx on public.submissions (customer_id, created_at desc);

-- ============ ROW LEVEL SECURITY ============
alter table public.profiles enable row level security;
alter table public.designs enable row level security;
alter table public.favorites enable row level security;
alter table public.stylist_inventory enable row level security;
alter table public.submissions enable row level security;

-- profiles: anyone signed in can see stylists; you can see yourself;
-- a stylist can see customers who sent them a design.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (
  role = 'stylist'
  or id = auth.uid()
  or exists (select 1 from public.submissions s where s.customer_id = profiles.id and s.stylist_id = auth.uid())
);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- designs: owner only
drop policy if exists "designs own" on public.designs;
create policy "designs own" on public.designs for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- favorites: owner only
drop policy if exists "favorites own" on public.favorites;
create policy "favorites own" on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- inventory: everyone signed in can read; stylists manage their own
drop policy if exists "inventory read" on public.stylist_inventory;
create policy "inventory read" on public.stylist_inventory for select to authenticated using (true);
drop policy if exists "inventory write own" on public.stylist_inventory;
create policy "inventory write own" on public.stylist_inventory for all to authenticated
  using (stylist_id = auth.uid())
  with check (stylist_id = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'stylist'));

-- submissions: both parties can read; customers create (to a real stylist);
-- customers can withdraw while still unread. Stylists reply via respond_to_submission().
drop policy if exists "submissions read" on public.submissions;
create policy "submissions read" on public.submissions for select to authenticated
  using (customer_id = auth.uid() or stylist_id = auth.uid());
drop policy if exists "submissions create" on public.submissions;
create policy "submissions create" on public.submissions for insert to authenticated
  with check (
    customer_id = auth.uid()
    and status = 'sent'
    and stylist_reply is null
    and exists (select 1 from public.profiles p where p.id = stylist_id and p.role = 'stylist')
  );
drop policy if exists "submissions withdraw" on public.submissions;
create policy "submissions withdraw" on public.submissions for delete to authenticated
  using (customer_id = auth.uid() and status = 'sent');

-- Stylist actions: mark viewed / respond. Only status + reply can change.
create or replace function public.respond_to_submission(sub_id uuid, new_status text, reply text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if new_status not in ('viewed', 'accepted', 'needs_changes', 'declined') then
    raise exception 'invalid status';
  end if;
  update public.submissions
     set status = case when new_status = 'viewed' and status <> 'sent' then status else new_status end,
         stylist_reply = coalesce(reply, stylist_reply),
         updated_at = now()
   where id = sub_id and stylist_id = auth.uid();
  if not found then raise exception 'not found'; end if;
end $$;
revoke all on function public.respond_to_submission(uuid, text, text) from public;
grant execute on function public.respond_to_submission(uuid, text, text) to authenticated;

-- ============ AI TRY-ON ALLOWANCE (same as supabase/tryon.sql) ============
create table if not exists public.tryon_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.tryon_usage enable row level security;
-- No policies: only the two functions below can read or change it.

-- Uses one try-on. Returns how many are left today, or -1 if the limit is reached.
create or replace function public.claim_tryon()
returns int language plpgsql security definer set search_path = public as $$
declare
  daily_limit constant int := 10;
  used int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.tryon_usage (user_id, day, count) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = tryon_usage.count + 1
  where tryon_usage.count < daily_limit
  returning count into used;
  if used is null then return -1; end if;
  return daily_limit - used;
end $$;

-- Gives one back when the AI fails, so people aren't charged for errors.
create or replace function public.refund_tryon()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.tryon_usage set count = greatest(count - 1, 0)
   where user_id = auth.uid() and day = current_date;
end $$;

revoke all on function public.claim_tryon() from public, anon;
revoke all on function public.refund_tryon() from public, anon;
grant execute on function public.claim_tryon() to authenticated;
grant execute on function public.refund_tryon() to authenticated;
