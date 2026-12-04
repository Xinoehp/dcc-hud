# Verifying the SQL against your live Supabase

Run the files in order: `schema.sql`, `seed.sql`, `pets.sql`, `pets_food.sql`, `pets_games.sql`,
`ledger.sql`, `economy.sql`, optionally `seed_economy.sql`. All are re-runnable, but never re-run
`pets_food.sql` after `pets_games.sql` (it would restore an older `pet_care`; re-run `pets_games.sql` afterwards if you do).

Easiest way to test without risk: use a throwaway Supabase project, or do it with two real accounts (one DM, one player) and tiny amounts.

## Checklist

**Wallet**
- [ ] DM > Table: award +10 to one player. Their Wallet shows 10; others unchanged.
- [ ] DM awards to several players at once. Each gets the amount.
- [ ] Player transfers more than their balance: friendly error, balance unchanged.
- [ ] Player transfers to themselves or a negative amount: rejected.
- [ ] Crew pool: contribute, then spend from the pool. Pool cannot go below zero.

**Privacy (RLS)**
- [ ] As player A, you can see your own balance and your crew pool, but not another crawler's wallet.
- [ ] As a player, you cannot call `award_points` (error: DM only).

**Shop**
- [ ] Buy an item with enough points: balance drops by price, item appears in the tray, stock drops by 1.
- [ ] Buy with too few points: rejected, nothing changes.
- [ ] Two players buy the last unit at once (two browsers): exactly one succeeds.
- [ ] Double-tap Buy on a phone: only one purchase (button disables while busy).

**Exchange**
- [ ] List a tray item: it leaves the tray and appears in listings (escrow).
- [ ] Cancel the listing: the item returns to the tray.
- [ ] Another player buys it: buyer pays price, seller receives price minus 10%, item moves to the buyer, the listing is closed.
- [ ] You cannot buy your own listing.

**Bets**
- [ ] DM creates a bet with 2 options. Players place wagers; each can back only one option.
- [ ] Resolve with a winner: winners get `floor(stake * total / winning_total)`; losers get nothing.
- [ ] Resolve where nobody backed the winner: everybody is refunded.
- [ ] Void a bet: all stakes are refunded.
- [ ] Wagering more than your balance is rejected.

**Realtime and backup**
- [ ] A DM award shows up on the player's phone without refresh.
- [ ] DM > Backup: export, then import into a spare project; counts match.

## Useful sanity queries (SQL editor)

```sql
-- Nothing should be negative
select * from ledger_balances where balance < 0;

-- Money is conserved: total of all ledger rows
select sum(amount) from ledger;

-- Open (unsold) listings
select * from listings where buyer_id is null;
```
