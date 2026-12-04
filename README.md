# Crawler HUD

A live game-show HUD for a Dungeon Crawler Carl-style D&D 5e campaign, to run alongside Roll20 and Discord. Static site on GitHub Pages; shared state, auth and realtime on the Supabase free tier. Built with Vite, React and TypeScript.

## Features

- Dual-AI theme (Syndicate System / Halaster Legacy), switched by the DM and applied to every client instantly.
- Realtime achievement, broadcast and Hijack banners with synthesized Web Audio sound effects (no audio files).
- Achievements map to a loot tier (none, or Bronze to Celestial). Awarding queues the paired box for each recipient.
- Bronze and Silver boxes roll server-side from the DM's pools. Gold, Platinum, Legendary and Celestial need a DM-attached item.
- Loot tray with "Copy for Roll20" (Roll20 chat template) and "Consume / Archive".
- Crawler header (stats, PK skull, boss stars per tier, badges, floor timer) and quest log with glitched-quest highlighting.
- DM panel: targeting (individual, squad, all), CRUD for everything, and JSON export/import.

## Setup

1. **Supabase**: create a free project. In the SQL editor run `supabase/schema.sql`, then `supabase/seed.sql`, then `supabase/pets.sql`, `supabase/pets_food.sql` and `supabase/pets_games.sql` (pets feature; DM gifts pets from the **Pets** tab, add species/sprites in `src/lib/pets.ts`; pets only eat loot-box items tagged with a "Pet food type"; playing happens via the mini-games in `src/games/`, see `createGame` in `src/games/index.ts` for adding more), then `supabase/ledger.sql` (points wallets, crew pool, and the DM **Table** tab with one-tap awards and moment markers; presets live in `src/lib/ledger.ts`), then `supabase/economy.sql` (DM-stocked shop, the player-to-player Exchange with a 10% Syndicate fee, parimutuel bets, all managed from the DM **Economy** tab; the **Recap** tab builds a Discord-ready episode summary from the log), and optionally `supabase/seed_economy.sql` (starter shop items). Test steps are in `supabase/VERIFY.md`.
2. **Auth**: Authentication > URL Configuration: set Site URL to your Pages URL (e.g. `https://USER.github.io/REPO/`) and add `http://localhost:5173/` to Redirect URLs. Email magic links are enabled by default.
3. **First DM**: in the SQL editor:
   ```sql
   insert into allowed_users (email, role) values ('you@example.com', 'dm');
   ```
   Sign in, then use the DM panel's Crawlers and Access tabs to add crawlers and the guest list (8 players).
4. **Local**: copy `.env.example` to `.env`, fill in the project URL and anon key (Settings > API), then `npm install` and `npm run dev`.
5. **Demo mode (no Supabase)**: run `npm run dev` and open `http://localhost:5173/?demo=dm` (or `?demo=player`). An in-memory fake backend with sample data is used, so you can test awards, loot boxes, broadcasts and themes instantly. State resets on reload. Set `VITE_DEMO=true` to force it on.
6. **Deploy**: push to `main`. In repo Settings > Pages choose "GitHub Actions". Add repo secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

The anon key is public by design. Row-level security is what protects data: players can read only their own crawler, squad-mates, quests and broadcasts targeted at them, and can write only through the `open_box` and `archive_tray_item` functions.

## Notes

- Boss stars use the DCC boss tiers: Neighborhood (Bronze), Borough (Silver), City (Gold), Province (Platinum), Country (Legendary), Floor (Celestial). In the DM panel set `boss_kills` as JSON, e.g. `{"bronze":2,"silver":1}`.
- Achievement banners show the title and description from the Syndicate side and the Halaster text as flavor.
- Players need one click on the page (or the Sound button) before browsers allow audio.
- Free Supabase projects pause after about a week of inactivity. Resume from the dashboard before a session.
- Import restores rows by id and never deletes. Loot boxes and the broadcast log are not part of the backup; everything else (crawlers, pets, wallets, shop, Exchange, bets) is. Take a backup before each session.

## Session-night checklist (DM)

Before: optionally run `supabase/seed_economy.sql` for a starter shop, tune prices in **Economy**, open any bets players can wager on, and resume the Supabase project if it is paused.
During: keep the **Table** tab open on your phone. Tap a point preset to award, and hit **Mark moment** when something memorable happens (no note-taking needed).
After: resolve open bets, then open **Recap** and paste the generated summary into Discord.

See `supabase/VERIFY.md` for a checklist to confirm the database works before your first session.
