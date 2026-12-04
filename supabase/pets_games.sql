-- Pets v3: mini-games. Run after pets.sql and pets_food.sql. Safe to re-run.
-- Plain "play" now happens through Treat Catch / Dungeon Run instead of a button.
-- Keep rules in sync with GAMES in src/lib/pets.ts.

alter table pets add column if not exists game_kind text;
alter table pets add column if not exists game_started_at timestamptz;
alter table pets add column if not exists best_catch int not null default 0;
alter table pets add column if not exists best_run int not null default 0;

create or replace function pet_slot(p_at timestamptz default now()) returns bigint
language sql immutable as $$ select floor(extract(epoch from p_at) / 10800)::bigint $$;

-- What a pet wants this window. Must match wantOf() in src/lib/pets.ts.
create or replace function pet_want(p_id uuid, p_at timestamptz default now()) returns text
language plpgsql immutable as $$
declare x bigint; raw bytea := decode(replace(p_id::text, '-', ''), 'hex');
begin
  x := get_byte(raw, 0) * 256 + get_byte(raw, 1) + pet_slot(p_at);
  x := (x * 1103515245 + 12345) % 2147483648;
  return (array['feed','play','rest','cuddle'])[((x / 65536) % 4)::int + 1];
end $$;

-- Returns the pet with time-decayed stats (not persisted).
create or replace function pet_decay(p pets) returns pets
language plpgsql stable as $$
declare h numeric := greatest(extract(epoch from (now() - p.updated_at)) / 3600.0, 0);
begin
  p.fullness := greatest(floor(p.fullness - 4 * h), 0)::int;
  p.happiness := greatest(floor(p.happiness - 3 * h), 0)::int;
  p.energy := greatest(floor(p.energy - 2 * h), 0)::int;
  return p;
end $$;

-- pet_care: feed (needs food), rest, cuddle. Play goes through the mini-games.
create or replace function pet_care(p_pet uuid, p_action text, p_item uuid default null) returns pets
language plpgsql security definer set search_path = public as $$
declare
  p pets; ti tray_items; bonus int := 0;
  diets jsonb := '{
    "mimic": ["treasure","meat"],
    "cube": ["arcane","plants","meat"],
    "owlbear": ["meat","plants"],
    "pseudodragon": ["meat","arcane"],
    "rustmonster": ["metal","treasure"]
  }';
begin
  select * into p from pets where id = p_pet and crawler_id = my_crawler() for update;
  if p.id is null then raise exception 'Pet not found'; end if;
  p := pet_decay(p);

  if p_action = 'feed' then
    select * into ti from tray_items
      where id = p_item and crawler_id = my_crawler() and not archived and diet is not null for update;
    if ti.id is null then raise exception 'Pick some food from your tray first'; end if;
    if not (diets -> p.species) ? ti.diet then raise exception '% sniffs the % and refuses.', p.name, ti.name; end if;
    if diets -> p.species ->> 0 = ti.diet then bonus := 1; end if;
    p.fullness := least(p.fullness + 30, 100); p.happiness := least(p.happiness + 5, 100);
    if ti.uses is null or ti.uses <= 1 then
      update tray_items set archived = true, uses = case when uses is null then null else 0 end where id = ti.id;
    else
      update tray_items set uses = uses - 1 where id = ti.id;
    end if;
  elsif p_action = 'rest' then
    p.energy := least(p.energy + 35, 100);
  elsif p_action = 'cuddle' then
    p.happiness := least(p.happiness + 10, 100);
  elsif p_action = 'play' then
    raise exception 'Play with a mini-game instead';
  else
    raise exception 'Unknown action';
  end if;

  if p_action = pet_want(p.id) and p.bond_slot <> pet_slot() then
    p.bond := p.bond + 2 + bonus;
    p.bond_slot := pet_slot();
  end if;

  update pets set fullness = p.fullness, happiness = p.happiness, energy = p.energy,
    bond = p.bond, bond_slot = p.bond_slot, updated_at = now()
    where id = p.id returning * into p;
  return p;
end $$;

create or replace function pet_game_start(p_pet uuid, p_game text) returns void
language plpgsql security definer set search_path = public as $$
declare p pets; need int;
begin
  select * into p from pets where id = p_pet and crawler_id = my_crawler() for update;
  if p.id is null then raise exception 'Pet not found'; end if;
  need := case p_game when 'treat_catch' then 20 when 'dungeon_run' then 40 else null end;
  if need is null then raise exception 'Unknown game'; end if;
  if pet_decay(p).energy < need then raise exception '% is too tired to play right now.', p.name; end if;
  update pets set game_kind = p_game, game_started_at = now() where id = p.id;
end $$;

-- Happiness gain is 10 + min(10, score / div). Scores are checked against wall-clock time since pet_game_start, so a forged score is capped.
create or replace function pet_game_finish(p_pet uuid, p_score int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p pets; elapsed numeric; score int; cost int; bonus_at int; per_sec numeric; slack int; cap int; div int;
  before_bond int; gained int := 0; best int;
begin
  select * into p from pets where id = p_pet and crawler_id = my_crawler() for update;
  if p.id is null then raise exception 'Pet not found'; end if;
  if p.game_started_at is null then raise exception 'No game in progress'; end if;

  elapsed := extract(epoch from (now() - p.game_started_at));
  if p.game_kind = 'treat_catch' then
    cost := 15; bonus_at := 20; per_sec := 8; slack := 5; cap := 400; div := 2;
  else
    cost := 30; bonus_at := 90; per_sec := 1; slack := 3; cap := 180; div := 9;
  end if;
  score := greatest(least(p_score, cap, floor(elapsed * per_sec + slack)::int), 0);

  p := pet_decay(p);
  before_bond := p.bond;
  p.happiness := least(p.happiness + 10 + least(score / div, 10), 100);
  p.energy := greatest(p.energy - cost, 0);
  p.fullness := greatest(p.fullness - 8, 0);

  if pet_want(p.id) = 'play' and p.bond_slot <> pet_slot() then
    gained := 2 + (case when score >= bonus_at then 1 else 0 end);
    p.bond := p.bond + gained;
    p.bond_slot := pet_slot();
  end if;

  if p.game_kind = 'treat_catch' then p.best_catch := greatest(p.best_catch, score);
  else p.best_run := greatest(p.best_run, score); end if;

  update pets set fullness = p.fullness, happiness = p.happiness, energy = p.energy, bond = p.bond,
    bond_slot = p.bond_slot, best_catch = p.best_catch, best_run = p.best_run,
    game_kind = null, game_started_at = null, updated_at = now()
    where id = p.id;
  return jsonb_build_object('score', score, 'bond_gained', gained);
end $$;

grant execute on function pet_care(uuid, text, uuid), pet_game_start(uuid, text), pet_game_finish(uuid, int) to authenticated;
revoke execute on function pet_decay(pets), pet_want(uuid, timestamptz), pet_slot(timestamptz) from public, anon, authenticated;
