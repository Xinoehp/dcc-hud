-- Economy: DM-stocked shop, player-to-player market ("the Syndicate Exchange"), and parimutuel bets.
-- Run once in the Supabase SQL editor after ledger.sql. Safe to re-run.
-- All money moves through the ledger table. Keep MARKET_FEE_PCT in src/lib/economy.ts in sync with market_fee_pct().

-- ---------- Shop ----------
create table if not exists shop_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sponsor text not null default '',
  rarity text not null default 'Common',
  mechanics text not null default '',
  flavor text not null default '',
  uses int,
  diet text,
  price int not null check (price > 0),
  stock int check (stock is null or stock >= 0),   -- null = unlimited
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function buy_item(p_item uuid) returns tray_items
language plpgsql security definer set search_path = public as $$
declare me uuid := my_crawler(); s shop_items; bal int; t tray_items;
begin
  if me is null then raise exception 'No crawler linked'; end if;
  select * into s from shop_items where id = p_item for update;
  if s.id is null or not s.active then raise exception 'That item is not for sale'; end if;
  if s.stock is not null and s.stock <= 0 then raise exception 'Sold out'; end if;
  perform 1 from crawlers where id = me for update;
  select coalesce(sum(amount), 0) into bal from ledger where crawler_id = me;
  if bal < s.price then raise exception 'Not enough points'; end if;
  insert into ledger (crawler_id, amount, kind, reason) values (me, -s.price, 'spend', 'Bought ' || s.name);
  if s.stock is not null then update shop_items set stock = stock - 1 where id = s.id; end if;
  insert into tray_items (crawler_id, name, rarity, mechanics, flavor, uses, diet)
    values (me, s.name, s.rarity, s.mechanics, s.flavor, s.uses, s.diet) returning * into t;
  return t;
end $$;

-- ---------- Market ----------
create table if not exists listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references crawlers(id) on delete cascade,
  buyer_id uuid references crawlers(id) on delete set null,
  name text not null,
  rarity text not null default '',
  mechanics text not null default '',
  flavor text not null default '',
  uses int,
  diet text,
  price int not null check (price > 0),
  status text not null default 'open' check (status in ('open','sold','cancelled')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create or replace function market_fee_pct() returns int language sql immutable as $$ select 10 $$;

-- Listing takes the item out of the seller's tray (escrow); cancelling or selling re-issues it.
create or replace function list_item(p_tray uuid, p_price int) returns listings
language plpgsql security definer set search_path = public as $$
declare me uuid := my_crawler(); t tray_items; l listings;
begin
  if me is null then raise exception 'No crawler linked'; end if;
  if p_price is null or p_price <= 0 then raise exception 'Price must be positive'; end if;
  select * into t from tray_items where id = p_tray and crawler_id = me and not archived for update;
  if t.id is null then raise exception 'Item not found'; end if;
  insert into listings (seller_id, name, rarity, mechanics, flavor, uses, diet, price)
    values (me, t.name, t.rarity, t.mechanics, t.flavor, t.uses, t.diet, p_price) returning * into l;
  delete from tray_items where id = t.id;
  return l;
end $$;

create or replace function cancel_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = public as $$
declare l listings;
begin
  select * into l from listings where id = p_listing for update;
  if l.id is null or l.status <> 'open' then raise exception 'Listing is not open'; end if;
  if l.seller_id is distinct from my_crawler() and not is_dm() then raise exception 'Not your listing'; end if;
  insert into tray_items (crawler_id, name, rarity, mechanics, flavor, uses, diet)
    values (l.seller_id, l.name, l.rarity, l.mechanics, l.flavor, l.uses, l.diet);
  update listings set status = 'cancelled', closed_at = now() where id = l.id;
end $$;

create or replace function buy_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := my_crawler(); l listings; bal int; fee int;
begin
  if me is null then raise exception 'No crawler linked'; end if;
  select * into l from listings where id = p_listing for update;
  if l.id is null or l.status <> 'open' then raise exception 'Listing is not open'; end if;
  if l.seller_id = me then raise exception 'You cannot buy your own listing'; end if;
  perform 1 from crawlers where id = me for update;
  select coalesce(sum(amount), 0) into bal from ledger where crawler_id = me;
  if bal < l.price then raise exception 'Not enough points'; end if;
  fee := floor(l.price * market_fee_pct() / 100.0)::int;
  insert into ledger (crawler_id, amount, kind, reason) values (me, -l.price, 'spend', 'Bought ' || l.name || ' on the Exchange');
  if l.price - fee > 0 then
    insert into ledger (crawler_id, amount, kind, reason)
      values (l.seller_id, l.price - fee, 'transfer', 'Sold ' || l.name || ' (Syndicate fee ' || fee || ')');
  end if;
  insert into tray_items (crawler_id, name, rarity, mechanics, flavor, uses, diet)
    values (me, l.name, l.rarity, l.mechanics, l.flavor, l.uses, l.diet);
  update listings set status = 'sold', buyer_id = me, closed_at = now() where id = l.id;
end $$;

-- ---------- Bets ----------
create table if not exists bets (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  status text not null default 'open' check (status in ('open','locked','resolved','void')),
  winner_option uuid,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create table if not exists bet_options (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null references bets(id) on delete cascade,
  label text not null
);
create table if not exists bet_wagers (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null references bets(id) on delete cascade,
  option_id uuid not null references bet_options(id) on delete cascade,
  crawler_id uuid not null references crawlers(id) on delete cascade,
  amount int not null check (amount > 0),
  created_at timestamptz not null default now()
);

-- DM: create a bet with its options in one call.
create or replace function create_bet(p_question text, p_options text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare b uuid; o text;
begin
  if not is_dm() then raise exception 'DM only'; end if;
  if coalesce(array_length(p_options, 1), 0) < 2 then raise exception 'A bet needs at least two options'; end if;
  insert into bets (question) values (p_question) returning id into b;
  foreach o in array p_options loop
    if trim(o) <> '' then insert into bet_options (bet_id, label) values (b, trim(o)); end if;
  end loop;
  return b;
end $$;

create or replace function place_bet(p_option uuid, p_amount int) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := my_crawler(); o bet_options; b bets; bal int; q text;
begin
  if me is null then raise exception 'No crawler linked'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Wager must be positive'; end if;
  select * into o from bet_options where id = p_option;
  select * into b from bets where id = o.bet_id for update;
  if b.id is null or b.status <> 'open' then raise exception 'Betting is closed'; end if;
  if exists (select 1 from bet_wagers where bet_id = b.id and crawler_id = me and option_id <> o.id) then
    raise exception 'You already backed a different outcome';
  end if;
  perform 1 from crawlers where id = me for update;
  select coalesce(sum(amount), 0) into bal from ledger where crawler_id = me;
  if bal < p_amount then raise exception 'Not enough points'; end if;
  insert into ledger (crawler_id, amount, kind, reason) values (me, -p_amount, 'spend', 'Bet: ' || b.question);
  insert into bet_wagers (bet_id, option_id, crawler_id, amount) values (b.id, o.id, me, p_amount);
end $$;

-- DM: pay the pool out to the winners in proportion to their stake; refund everyone if nobody won.
create or replace function resolve_bet(p_bet uuid, p_option uuid) returns int
language plpgsql security definer set search_path = public as $$
declare b bets; total int; win int; w record; paid int := 0;
begin
  if not is_dm() then raise exception 'DM only'; end if;
  select * into b from bets where id = p_bet for update;
  if b.id is null or b.status in ('resolved','void') then raise exception 'Bet is already settled'; end if;
  if not exists (select 1 from bet_options where id = p_option and bet_id = b.id) then raise exception 'Unknown option'; end if;
  select coalesce(sum(amount), 0) into total from bet_wagers where bet_id = b.id;
  select coalesce(sum(amount), 0) into win from bet_wagers where bet_id = b.id and option_id = p_option;
  if win = 0 then
    for w in select crawler_id, sum(amount) amt from bet_wagers where bet_id = b.id group by crawler_id loop
      insert into ledger (crawler_id, amount, kind, reason) values (w.crawler_id, w.amt, 'award', 'Bet refunded (no winners): ' || b.question);
    end loop;
  else
    for w in select crawler_id, sum(amount) amt from bet_wagers where bet_id = b.id and option_id = p_option group by crawler_id loop
      insert into ledger (crawler_id, amount, kind, reason)
        values (w.crawler_id, floor(w.amt::numeric * total / win)::int, 'award', 'Won the bet: ' || b.question);
      paid := paid + 1;
    end loop;
  end if;
  update bets set status = 'resolved', winner_option = p_option, resolved_at = now() where id = b.id;
  return paid;
end $$;

create or replace function void_bet(p_bet uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bets; w record;
begin
  if not is_dm() then raise exception 'DM only'; end if;
  select * into b from bets where id = p_bet for update;
  if b.id is null or b.status in ('resolved','void') then raise exception 'Bet is already settled'; end if;
  for w in select crawler_id, sum(amount) amt from bet_wagers where bet_id = b.id group by crawler_id loop
    insert into ledger (crawler_id, amount, kind, reason) values (w.crawler_id, w.amt, 'award', 'Bet voided, stake returned: ' || b.question);
  end loop;
  update bets set status = 'void', resolved_at = now() where id = b.id;
end $$;

-- ---------- Security ----------
alter table shop_items enable row level security;
alter table listings enable row level security;
alter table bets enable row level security;
alter table bet_options enable row level security;
alter table bet_wagers enable row level security;

drop policy if exists dm_all on shop_items;
create policy dm_all on shop_items for all using (is_dm()) with check (is_dm());
drop policy if exists p_shop on shop_items;
create policy p_shop on shop_items for select using (is_member() and active);

drop policy if exists dm_all on listings;
create policy dm_all on listings for all using (is_dm()) with check (is_dm());
drop policy if exists p_listings on listings;
create policy p_listings on listings for select
  using (is_member() and (status = 'open' or seller_id = my_crawler() or buyer_id = my_crawler()));

drop policy if exists dm_all on bets;
create policy dm_all on bets for all using (is_dm()) with check (is_dm());
drop policy if exists p_bets on bets;
create policy p_bets on bets for select using (is_member());
drop policy if exists dm_all on bet_options;
create policy dm_all on bet_options for all using (is_dm()) with check (is_dm());
drop policy if exists p_bet_options on bet_options;
create policy p_bet_options on bet_options for select using (is_member());
drop policy if exists dm_all on bet_wagers;
create policy dm_all on bet_wagers for all using (is_dm()) with check (is_dm());
drop policy if exists p_bet_wagers on bet_wagers;
create policy p_bet_wagers on bet_wagers for select using (is_member());

grant select, insert, update, delete on shop_items, listings, bets, bet_options, bet_wagers to authenticated;
grant execute on function buy_item(uuid), list_item(uuid, int), cancel_listing(uuid), buy_listing(uuid),
  create_bet(text, text[]), place_bet(uuid, int), resolve_bet(uuid, uuid), void_bet(uuid) to authenticated;

do $$ declare t text; begin
  foreach t in array array['shop_items','listings','bets','bet_options','bet_wagers'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;
