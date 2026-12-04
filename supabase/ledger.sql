-- Ledger: crawler wallets, the DM's live points remote, crew pools, and "moment" markers.
-- Run once in the Supabase SQL editor (after schema.sql). Safe to re-run.
-- A balance is the sum of a crawler's ledger rows. A crew pool is the sum of rows with squad_id set
-- and crawler_id null, so every movement of money leaves an audit trail.

create table if not exists ledger (
  id uuid primary key default gen_random_uuid(),
  crawler_id uuid references crawlers(id) on delete cascade,
  squad_id uuid references squads(id) on delete cascade,
  amount int not null check (amount <> 0),
  kind text not null check (kind in ('award','transfer','pool','spend','adjust')),
  reason text not null default '',
  created_at timestamptz not null default now(),
  check ((crawler_id is null) <> (squad_id is null))
);
create index if not exists ledger_crawler_idx on ledger (crawler_id);
create index if not exists ledger_squad_idx on ledger (squad_id);

create table if not exists moments (
  id uuid primary key default gen_random_uuid(),
  note text not null default '',
  created_at timestamptz not null default now()
);

-- DM: award (or dock, if negative) points to one or more crawlers and flash a toast on their screens.
create or replace function award_points(p_crawlers uuid[], p_amount int, p_reason text) returns int
language plpgsql security definer set search_path = public as $$
declare c uuid; n int := 0; label text;
begin
  if not is_dm() then raise exception 'DM only'; end if;
  if p_amount = 0 then raise exception 'Amount must not be zero'; end if;
  label := coalesce(nullif(trim(p_reason), ''), case when p_amount > 0 then 'Points awarded' else 'Points docked' end);
  foreach c in array p_crawlers loop
    insert into ledger (crawler_id, amount, kind, reason) values (c, p_amount, 'award', label);
    insert into broadcasts (kind, target_type, target_id, syndicate_text, halaster_text)
      values ('broadcast', 'crawler', c,
              (case when p_amount > 0 then '+' else '' end) || p_amount || ' points: ' || label,
              (case when p_amount > 0 then '+' else '' end) || p_amount || ' points: ' || label);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Player: send points to another crawler.
create or replace function transfer_points(p_to uuid, p_amount int, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := my_crawler(); bal int; other text; mine text;
begin
  if me is null then raise exception 'No crawler linked'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be positive'; end if;
  if p_to = me then raise exception 'You cannot pay yourself'; end if;
  select name into other from crawlers where id = p_to;
  if other is null then raise exception 'Crawler not found'; end if;
  select name into mine from crawlers where id = me for update;
  select coalesce(sum(amount), 0) into bal from ledger where crawler_id = me;
  if bal < p_amount then raise exception 'Not enough points'; end if;
  insert into ledger (crawler_id, amount, kind, reason)
    values (me, -p_amount, 'transfer', 'Sent to ' || other || coalesce(nullif(' - ' || trim(p_note), ' - '), ''));
  insert into ledger (crawler_id, amount, kind, reason)
    values (p_to, p_amount, 'transfer', 'From ' || mine || coalesce(nullif(' - ' || trim(p_note), ' - '), ''));
end $$;

-- Player: pay into (positive) or draw from (negative) the crew pool.
create or replace function pool_points(p_amount int) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := my_crawler(); sq uuid := my_squad(); bal int; pool int;
begin
  if me is null or sq is null then raise exception 'You are not in a crew'; end if;
  if p_amount is null or p_amount = 0 then raise exception 'Amount must not be zero'; end if;
  perform 1 from crawlers where id = me for update;  -- same lock every spend uses, so no double-spend
  perform 1 from squads where id = sq for update;
  select coalesce(sum(amount), 0) into bal from ledger where crawler_id = me;
  select coalesce(sum(amount), 0) into pool from ledger where squad_id = sq;
  if p_amount > 0 and bal < p_amount then raise exception 'Not enough points'; end if;
  if p_amount < 0 and pool < -p_amount then raise exception 'The crew pool does not have enough'; end if;
  insert into ledger (crawler_id, amount, kind, reason)
    values (me, -p_amount, 'pool', case when p_amount > 0 then 'Paid into crew pool' else 'Drew from crew pool' end);
  insert into ledger (squad_id, amount, kind, reason)
    values (sq, p_amount, 'pool', (select name from crawlers where id = me) ||
            case when p_amount > 0 then ' paid in' else ' drew out' end);
end $$;

-- Balances computed in the database so the client never sums a truncated (1000-row) ledger.
-- security_invoker makes the view obey ledger's RLS: players see only their own and their crew's totals.
create or replace view ledger_balances with (security_invoker = true) as
  select crawler_id, squad_id, sum(amount)::int as balance from ledger group by crawler_id, squad_id;
grant select on ledger_balances to authenticated;

alter table ledger enable row level security;
alter table moments enable row level security;
drop policy if exists dm_all on ledger;
create policy dm_all on ledger for all using (is_dm()) with check (is_dm());
drop policy if exists p_ledger on ledger;
create policy p_ledger on ledger for select
  using (crawler_id = my_crawler() or (squad_id is not null and squad_id = my_squad()));
drop policy if exists dm_all on moments;
create policy dm_all on moments for all using (is_dm()) with check (is_dm());

grant select, insert, update, delete on ledger, moments to authenticated;
grant execute on function award_points(uuid[], int, text), transfer_points(uuid, int, text),
  pool_points(int) to authenticated;

do $$ declare t text; begin
  foreach t in array array['ledger','moments'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;
