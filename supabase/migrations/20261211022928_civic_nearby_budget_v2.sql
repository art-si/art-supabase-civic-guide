-- Civic's own quota only. A name collision must stop this migration, never
-- change another application's schema ACL. No user identity or location data.
create schema civic_guide_internal;
revoke all on schema civic_guide_internal from public, anon, authenticated;
grant usage on schema civic_guide_internal to service_role;

create table civic_guide_internal.nearby_budget (
  singleton boolean primary key default true check (singleton),
  minute_epoch bigint not null,
  day_utc date not null,
  minute_count integer not null check (minute_count between 0 and 24),
  day_count integer not null check (day_count between 0 and 600)
);
insert into civic_guide_internal.nearby_budget values (true, 0, date '1970-01-01', 0, 0);
alter table civic_guide_internal.nearby_budget enable row level security;
revoke all on civic_guide_internal.nearby_budget from public, anon, authenticated, service_role;
grant select, update (minute_epoch, day_utc, minute_count, day_count)
  on civic_guide_internal.nearby_budget to service_role;

-- Production previously put the Civic counter in the shared private schema.
-- Preserve already-used quota, and don't change the shared schema's grants.
do $upgrade$
begin
  if to_regclass('private.civic_nearby_budget') is not null then
    execute 'lock table private.civic_nearby_budget in access exclusive mode';
    execute 'update civic_guide_internal.nearby_budget as target
             set minute_epoch = legacy.minute_epoch, day_utc = legacy.day_utc,
                 minute_count = legacy.minute_count, day_count = legacy.day_count
             from private.civic_nearby_budget as legacy where target.singleton and legacy.singleton';
  end if;
end;
$upgrade$;

-- Security invoker: the Edge function's server-only service_role has BYPASSRLS
-- on Supabase. No caller is elevated to the migration owner.
create function public.civic_nearby_claim_budget_v2()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  state civic_guide_internal.nearby_budget%rowtype;
  now_at timestamptz;
  minute_now bigint;
  utc_today date;
  wait_s integer;
begin
  -- One short serialization point for all isolates. Read the wall clock after
  -- obtaining the lock so queued requests cannot roll counters backwards.
  select * into strict state from civic_guide_internal.nearby_budget where singleton for update;
  now_at := clock_timestamp();
  minute_now := floor(extract(epoch from now_at) / 60)::bigint;
  utc_today := (now_at at time zone 'UTC')::date;
  if state.day_utc = utc_today and state.day_count >= 600 then
    wait_s := ceil(extract(epoch from (((utc_today + 1)::timestamp at time zone 'UTC') - now_at)))::integer;
    return jsonb_build_object('allowed', false, 'window', 'day', 'retryAfter', greatest(wait_s, 1));
  end if;
  if state.minute_epoch = minute_now and state.minute_count >= 24 then
    wait_s := ceil((minute_now + 1) * 60 - extract(epoch from now_at))::integer;
    return jsonb_build_object('allowed', false, 'window', 'minute', 'retryAfter', greatest(wait_s, 1));
  end if;
  update civic_guide_internal.nearby_budget
     set minute_epoch = minute_now, day_utc = utc_today,
         minute_count = case when state.minute_epoch = minute_now then state.minute_count + 1 else 1 end,
         day_count = case when state.day_utc = utc_today then state.day_count + 1 else 1 end
   where singleton;
  return jsonb_build_object('allowed', true);
end;
$$;

revoke all on function public.civic_nearby_claim_budget_v2() from public, anon, authenticated;
grant execute on function public.civic_nearby_claim_budget_v2() to service_role;

-- The currently deployed Edge function expects boolean. Keep that contract
-- while both Edge versions use the same quota during the rollout.
create or replace function public.civic_nearby_claim_budget()
returns boolean
language sql
security invoker
set search_path = ''
as $legacy$
  select (public.civic_nearby_claim_budget_v2() ->> 'allowed')::boolean
$legacy$;

revoke all on function public.civic_nearby_claim_budget() from public, anon, authenticated;
grant execute on function public.civic_nearby_claim_budget() to service_role;
