-- Pets v2: food from loot boxes, species diets, once-per-window bond, DM-approved bond tiers.
-- Run after schema.sql and pets.sql. Safe to re-run.
-- Keep WANTS / slot length / bond gains / diets in sync with src/lib/pets.ts.

alter table loot_pool_items add column if not exists diet text;
alter table tray_items add column if not exists diet text;  -- non-null = this item is pet food
alter table pets add column if not exists bond_slot bigint not null default 0;
alter table pets add column if not exists approved_tier int not null default 0 check (approved_tier between 0 and 3);

-- open_box now copies the diet tag so loot can be food.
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
                               'mechanics', pool.mechanics, 'flavor', pool.flavor, 'diet', pool.diet);
  else
    select lbp.item into item from loot_box_presets lbp where lbp.box_id = b.id;
    if item is null then raise exception 'DM has not attached an item to this box'; end if;
  end if;

  insert into tray_items (crawler_id, box_id, name, rarity, mechanics, flavor, uses, diet)
  values (b.crawler_id, b.id, item ->> 'name', coalesce(item ->> 'rarity','Common'),
          coalesce(item ->> 'mechanics',''), coalesce(item ->> 'flavor',''),
          nullif(item ->> 'uses','')::int, nullif(item ->> 'diet',''))
  returning * into t;

  update loot_boxes set status = 'opened', opened_at = now() where id = b.id;
  return t;
end $$;

-- Free feeding is gone: replace the old 2-arg function.
drop function if exists pet_care(uuid, text);

create or replace function pet_care(p_pet uuid, p_action text, p_item uuid default null) returns pets
language plpgsql security definer set search_path = public as $$
declare
  p pets; ti tray_items;
  h numeric; f int; hp int; en int; bd int;
  slot bigint; x bigint; want text;
  diets jsonb := '{
    "mimic": ["treasure","meat"],
    "cube": ["arcane","plants","meat"],
    "owlbear": ["meat","plants"],
    "pseudodragon": ["meat","arcane"],
    "rustmonster": ["metal","treasure"]
  }';
  fav text; ok boolean;
begin
  select * into p from pets where id = p_pet and crawler_id = my_crawler() for update;
  if p.id is null then raise exception 'Pet not found'; end if;

  h := greatest(extract(epoch from (now() - p.updated_at)) / 3600.0, 0);
  f := greatest(floor(p.fullness - 4 * h), 0)::int;
  hp := greatest(floor(p.happiness - 3 * h), 0)::int;
  en := greatest(floor(p.energy - 2 * h), 0)::int;
  bd := p.bond;

  slot := floor(extract(epoch from now()) / 10800)::bigint;
  x := get_byte(decode(replace(p.id::text, '-', ''), 'hex'), 0) * 256
     + get_byte(decode(replace(p.id::text, '-', ''), 'hex'), 1) + slot;
  x := (x * 1103515245 + 12345) % 2147483648;
  want := (array['feed','play','rest','cuddle'])[((x / 65536) % 4)::int + 1];

  if p_action = 'feed' then
    select * into ti from tray_items
      where id = p_item and crawler_id = my_crawler() and not archived and diet is not null for update;
    if ti.id is null then raise exception 'Pick some food from your tray first'; end if;
    select exists (select 1 from jsonb_array_elements_text(diets -> p.species) d where d = ti.diet) into ok;
    if not ok then raise exception '% sniffs the % and refuses.', p.name, ti.name; end if;
    fav := diets -> p.species ->> 0;
    f := least(f + 30, 100); hp := least(hp + 5, 100);
    if ti.uses is null or ti.uses <= 1 then
      update tray_items set archived = true, uses = case when uses is null then null else 0 end where id = ti.id;
    else
      update tray_items set uses = uses - 1 where id = ti.id;
    end if;
  elsif p_action = 'play' then
    hp := least(hp + 25, 100); en := greatest(en - 15, 0); f := greatest(f - 8, 0);
  elsif p_action = 'rest' then
    en := least(en + 35, 100);
  elsif p_action = 'cuddle' then
    hp := least(hp + 10, 100);
  else
    raise exception 'Unknown action';
  end if;

  -- Bond: only once per 3h window, only for what the pet currently wants.
  if p_action = want and p.bond_slot <> slot then
    bd := bd + 2;
    if p_action = 'feed' and ti.diet = fav then bd := bd + 1; end if;
    p.bond_slot := slot;
  end if;

  update pets set fullness = f, happiness = hp, energy = en, bond = bd, bond_slot = p.bond_slot, updated_at = now()
    where id = p.id returning * into p;
  return p;
end $$;

grant execute on function pet_care(uuid, text, uuid) to authenticated;
