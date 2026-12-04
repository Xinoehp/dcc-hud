-- Pets feature. Run once in the Supabase SQL editor (after schema.sql).
-- Stats are 0-100 (100 = great) and decay with time; the client computes the live value from
-- the stored value + updated_at, and pet_care() persists the decayed value when a player acts.
-- Keep the decay rates and action effects in sync with src/lib/pets.ts.

create table if not exists pets (
  id uuid primary key default gen_random_uuid(),
  crawler_id uuid not null references crawlers(id) on delete cascade,
  species text not null,
  name text not null,
  fullness int not null default 80 check (fullness between 0 and 100),
  happiness int not null default 80 check (happiness between 0 and 100),
  energy int not null default 80 check (energy between 0 and 100),
  bond int not null default 0 check (bond >= 0),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- When the DM edits a stat by hand, restart the decay clock from now.
create or replace function pets_touch() returns trigger language plpgsql as $$
begin
  if new.fullness is distinct from old.fullness or new.happiness is distinct from old.happiness
     or new.energy is distinct from old.energy then
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists pets_touch on pets;
create trigger pets_touch before update on pets for each row execute function pets_touch();

create or replace function pet_care(p_pet uuid, p_action text) returns pets
language plpgsql security definer set search_path = public as $$
declare p pets; h numeric; f int; hp int; en int; bd int;
begin
  select * into p from pets where id = p_pet and crawler_id = my_crawler();
  if p.id is null then raise exception 'Pet not found'; end if;
  h := greatest(extract(epoch from (now() - p.updated_at)) / 3600.0, 0);
  f := greatest(floor(p.fullness - 4 * h), 0)::int;
  hp := greatest(floor(p.happiness - 3 * h), 0)::int;
  en := greatest(floor(p.energy - 2 * h), 0)::int;
  bd := p.bond;
  if p_action = 'feed' then
    f := least(f + 30, 100); hp := least(hp + 5, 100); bd := bd + 1;
  elsif p_action = 'play' then
    hp := least(hp + 25, 100); en := greatest(en - 15, 0); f := greatest(f - 8, 0); bd := bd + 2;
  elsif p_action = 'rest' then
    en := least(en + 35, 100);
  elsif p_action = 'cuddle' then
    hp := least(hp + 10, 100); bd := bd + 1;
  else
    raise exception 'Unknown action';
  end if;
  update pets set fullness = f, happiness = hp, energy = en, bond = bd, updated_at = now()
    where id = p.id returning * into p;
  return p;
end $$;

create or replace function give_pet(p_species text, p_name text, p_type text, p_target uuid) returns int
language plpgsql security definer set search_path = public as $$
declare c uuid; n int := 0;
begin
  if not is_dm() then raise exception 'DM only'; end if;
  for c in select resolve_targets(p_type, p_target) loop
    insert into pets (crawler_id, species, name) values (c, p_species, p_name);
    n := n + 1;
  end loop;
  return n;
end $$;

alter table pets enable row level security;
drop policy if exists dm_all on pets;
create policy dm_all on pets for all using (is_dm()) with check (is_dm());
drop policy if exists p_pets on pets;
create policy p_pets on pets for select using (crawler_id = my_crawler());

grant select, insert, update, delete on pets to authenticated;
grant execute on function pet_care(uuid, text), give_pet(text, text, text, uuid) to authenticated;

alter publication supabase_realtime add table pets;
