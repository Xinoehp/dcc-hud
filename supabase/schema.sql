-- DCC HUD schema. Run once in the Supabase SQL editor, then run seed.sql.

-- ---------- tables ----------
create table squads (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table crawlers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  squad_id uuid references squads(id) on delete set null,
  floor int not null default 1,
  views bigint not null default 0,
  followers bigint not null default 0,
  favourites bigint not null default 0,
  sponsors int not null default 0,
  pk boolean not null default false,
  boss_kills jsonb not null default '{}'::jsonb,  -- {"bronze":2,"silver":1,...} one star per boss tier
  badges jsonb not null default '[]'::jsonb       -- ["Badge text", ...]
);

-- Guest list. The DM adds rows by email; sign-in itself is Supabase magic link.
create table allowed_users (
  email text primary key,
  role text not null default 'player' check (role in ('dm','player')),
  crawler_id uuid references crawlers(id) on delete set null
);

create table global_state (
  id int primary key default 1 check (id = 1),
  theme text not null default 'syndicate' check (theme in ('syndicate','halaster')),
  timer_label text not null default 'Floor timer',
  timer_end timestamptz
);
insert into global_state (id) values (1);

create table loot_themes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table loot_pool_items (
  id uuid primary key default gen_random_uuid(),
  theme_id uuid not null references loot_themes(id) on delete cascade,
  tier text not null check (tier in ('bronze','silver')),
  name text not null,
  rarity text not null default 'Common',
  mechanics text not null default '',
  flavor text not null default '',
  weight int not null default 1 check (weight > 0)
);

create table achievements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  ai_flavor text not null default '',
  loot_tier text check (loot_tier in ('bronze','silver','gold','platinum','legendary','celestial')),
  loot_theme_id uuid references loot_themes(id) on delete set null
);

create table awarded_achievements (
  id uuid primary key default gen_random_uuid(),
  achievement_id uuid not null references achievements(id) on delete cascade,
  crawler_id uuid not null references crawlers(id) on delete cascade,
  awarded_at timestamptz not null default now()
);

create table loot_boxes (
  id uuid primary key default gen_random_uuid(),
  crawler_id uuid not null references crawlers(id) on delete cascade,
  tier text not null check (tier in ('bronze','silver','gold','platinum','legendary','celestial')),
  theme_id uuid references loot_themes(id) on delete set null,
  status text not null default 'unopened' check (status in ('unopened','opened')),
  source_achievement_id uuid references achievements(id) on delete set null,
  created_at timestamptz not null default now(),
  opened_at timestamptz
);

-- Hidden contents for DM-attached boxes. Players cannot read this table.
create table loot_box_presets (
  box_id uuid primary key references loot_boxes(id) on delete cascade,
  item jsonb not null  -- {name, rarity, mechanics, flavor, uses?}
);

create table tray_items (
  id uuid primary key default gen_random_uuid(),
  crawler_id uuid not null references crawlers(id) on delete cascade,
  box_id uuid references loot_boxes(id) on delete set null,
  name text not null,
  rarity text not null default 'Common',
  mechanics text not null default '',
  flavor text not null default '',
  uses int,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table quests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  status text not null default 'active' check (status in ('active','completed','glitched')),
  scope text not null default 'all' check (scope in ('crawler','squad','all')),
  target_id uuid,
  syndicate_text text not null default '',
  halaster_text text not null default ''
);

create table broadcasts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('achievement','broadcast','hijack')),
  target_type text not null check (target_type in ('crawler','squad','all')),
  target_id uuid,
  syndicate_text text not null default '',
  halaster_text text not null default '',
  tier text,
  created_at timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function is_dm() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from allowed_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email','')) and role = 'dm');
$$;

create or replace function is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from allowed_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email','')));
$$;

create or replace function my_crawler() returns uuid
language sql stable security definer set search_path = public as $$
  select crawler_id from allowed_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email','')) limit 1;
$$;

create or replace function my_squad() returns uuid
language sql stable security definer set search_path = public as $$
  select squad_id from crawlers where id = my_crawler();
$$;

create or replace function can_see(p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_dm() or p_type = 'all'
    or (p_type = 'crawler' and p_id = my_crawler())
    or (p_type = 'squad' and p_id = my_squad());
$$;

create or replace function my_profile() returns allowed_users
language sql stable security definer set search_path = public as $$
  select * from allowed_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email','')) limit 1;
$$;

create or replace function resolve_targets(p_type text, p_id uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from crawlers
  where (p_type = 'all')
     or (p_type = 'crawler' and id = p_id)
     or (p_type = 'squad' and squad_id = p_id);
$$;

-- ---------- RPCs ----------
create or replace function open_box(p_box uuid) returns tray_items
language plpgsql security definer set search_path = public as $$
declare
  b loot_boxes;
  item jsonb;
  pool loot_pool_items;
  t tray_items;
begin
  select * into b from loot_boxes where id = p_box for update;
  if b.id is null or b.crawler_id is distinct from my_crawler() then
    raise exception 'Box not found';
  end if;
  if b.status <> 'unopened' then raise exception 'Box already opened'; end if;

  if b.tier in ('bronze','silver') then
    select * into pool from loot_pool_items
      where theme_id = b.theme_id and tier = b.tier
      order by -ln(1 - random()) / weight limit 1;
    if pool.id is null then raise exception 'No loot configured for this box'; end if;
    item := jsonb_build_object('name', pool.name, 'rarity', pool.rarity,
                               'mechanics', pool.mechanics, 'flavor', pool.flavor);
  else
    select lbp.item into item from loot_box_presets lbp where lbp.box_id = b.id;
    if item is null then raise exception 'DM has not attached an item to this box'; end if;
  end if;

  insert into tray_items (crawler_id, box_id, name, rarity, mechanics, flavor, uses)
  values (b.crawler_id, b.id, item ->> 'name', coalesce(item ->> 'rarity','Common'),
          coalesce(item ->> 'mechanics',''), coalesce(item ->> 'flavor',''),
          nullif(item ->> 'uses','')::int)
  returning * into t;

  update loot_boxes set status = 'opened', opened_at = now() where id = b.id;
  return t;
end $$;

create or replace function archive_tray_item(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update tray_items set archived = true
    where id = p_id and crawler_id = my_crawler();
end $$;

create or replace function push_loot_box(p_tier text, p_theme uuid, p_preset jsonb,
                                         p_type text, p_target uuid) returns int
language plpgsql security definer set search_path = public as $$
declare c uuid; n int := 0; bid uuid;
begin
  if not is_dm() then raise exception 'DM only'; end if;
  if p_tier not in ('bronze','silver') and (p_preset is null or coalesce(p_preset ->> 'name','') = '') then
    raise exception 'Gold and higher boxes need a custom item attached';
  end if;
  for c in select resolve_targets(p_type, p_target) loop
    insert into loot_boxes (crawler_id, tier, theme_id) values (c, p_tier, p_theme) returning id into bid;
    if p_tier not in ('bronze','silver') then
      insert into loot_box_presets (box_id, item) values (bid, p_preset);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function award_achievement(p_achievement uuid, p_preset jsonb,
                                             p_type text, p_target uuid) returns int
language plpgsql security definer set search_path = public as $$
declare a achievements; c uuid; n int := 0; bid uuid;
begin
  if not is_dm() then raise exception 'DM only'; end if;
  select * into a from achievements where id = p_achievement;
  if a.id is null then raise exception 'Achievement not found'; end if;
  if a.loot_tier is not null and a.loot_tier not in ('bronze','silver')
     and (p_preset is null or coalesce(p_preset ->> 'name','') = '') then
    raise exception 'This achievement pays a % box; attach a custom item first', a.loot_tier;
  end if;

  for c in select resolve_targets(p_type, p_target) loop
    insert into awarded_achievements (achievement_id, crawler_id) values (a.id, c);
    if a.loot_tier is not null then
      insert into loot_boxes (crawler_id, tier, theme_id, source_achievement_id)
        values (c, a.loot_tier, a.loot_theme_id, a.id) returning id into bid;
      if a.loot_tier not in ('bronze','silver') then
        insert into loot_box_presets (box_id, item) values (bid, p_preset);
      end if;
    end if;
    n := n + 1;
  end loop;

  -- title and description share syndicate_text, split on '|' by the client
  insert into broadcasts (kind, target_type, target_id, syndicate_text, halaster_text, tier)
    values ('achievement', p_type, p_target, a.title || '|' || a.description, a.ai_flavor, a.loot_tier);
  return n;
end $$;

-- ---------- RLS ----------
alter table squads enable row level security;
alter table crawlers enable row level security;
alter table allowed_users enable row level security;
alter table global_state enable row level security;
alter table loot_themes enable row level security;
alter table loot_pool_items enable row level security;
alter table achievements enable row level security;
alter table awarded_achievements enable row level security;
alter table loot_boxes enable row level security;
alter table loot_box_presets enable row level security;
alter table tray_items enable row level security;
alter table quests enable row level security;
alter table broadcasts enable row level security;

-- DM: full access everywhere
do $$
declare t text;
begin
  foreach t in array array['squads','crawlers','allowed_users','global_state','loot_themes',
    'loot_pool_items','achievements','awarded_achievements','loot_boxes','loot_box_presets',
    'tray_items','quests','broadcasts'] loop
    execute format('create policy dm_all on %I for all using (is_dm()) with check (is_dm())', t);
  end loop;
end $$;

-- Players: read-only on what is intended for them
create policy p_squads on squads for select using (is_member() and id = my_squad());
create policy p_crawlers on crawlers for select
  using (is_member() and (id = my_crawler() or (squad_id is not null and squad_id = my_squad())));
create policy p_self on allowed_users for select using (lower(email) = lower(coalesce(auth.jwt() ->> 'email','')));
create policy p_global on global_state for select using (is_member());
create policy p_themes on loot_themes for select using (is_member());
create policy p_awards on awarded_achievements for select using (crawler_id = my_crawler());
create policy p_achievements on achievements for select
  using (id in (select achievement_id from awarded_achievements where crawler_id = my_crawler()));
create policy p_boxes on loot_boxes for select using (crawler_id = my_crawler());
create policy p_tray on tray_items for select using (crawler_id = my_crawler());
create policy p_quests on quests for select using (can_see(scope, target_id));
create policy p_broadcasts on broadcasts for select using (can_see(target_type, target_id));

-- ---------- Privileges ----------
-- Supabase no longer grants new tables to API roles automatically. RLS policies below still decide row access.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

grant execute on function open_box(uuid), archive_tray_item(uuid), my_profile() to authenticated;
revoke execute on function resolve_targets(text, uuid) from public, anon, authenticated;
grant execute on function push_loot_box(text, uuid, jsonb, text, uuid) to authenticated;
grant execute on function award_achievement(uuid, jsonb, text, uuid) to authenticated;

-- ---------- Realtime ----------
alter publication supabase_realtime add table
  global_state, broadcasts, loot_boxes, tray_items, quests, crawlers, awarded_achievements, squads;
