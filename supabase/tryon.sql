-- Realistic AI try-on: daily allowance per account.
-- Run once in Supabase → SQL Editor (also included at the end of schema.sql).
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
