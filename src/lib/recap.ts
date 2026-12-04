import type { Bet, BetOption, Listing, Wager } from './economy'
import type { LedgerRow, Moment } from './ledger'
import type { Crawler } from './types'

export interface RecapInput {
  since: Date
  crawlers: Crawler[]
  ledger: LedgerRow[]
  moments: Moment[]
  bets: Bet[]
  options: BetOption[]
  wagers: Wager[]
  listings: Listing[]
}

const after = (iso: string | null, since: Date) => !!iso && new Date(iso).getTime() >= since.getTime()

// Builds a Discord-ready, Announcer-voiced episode recap from everything logged since `since`.
// Pure function so it is easy to test and tweak without touching the UI.
export function buildRecap(i: RecapInput): string {
  const name = (id: string | null) => i.crawlers.find((c) => c.id === id)?.name ?? 'Unknown crawler'
  const out: string[] = ['**📺 DUNGEON CRAWLER WORLD: TORIL: EPISODE RECAP**', '']

  const awards = i.ledger.filter((r) => r.kind === 'award' && r.crawler_id && after(r.created_at, i.since))
  const byCrawler = new Map<string, number>()
  awards.forEach((r) => byCrawler.set(r.crawler_id!, (byCrawler.get(r.crawler_id!) ?? 0) + r.amount))
  if (byCrawler.size) {
    out.push('**🏆 Audience favourites (points earned)**')
    ;[...byCrawler.entries()]
      .sort((a, b) => b[1] - a[1])
      .forEach(([id, pts], n) => out.push(`${n + 1}. ${name(id)}: ${pts > 0 ? '+' : ''}${pts}`))
    out.push('')
    out.push('**🎬 Highlights reel**')
    awards
      .slice()
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .forEach((r) => out.push(`- ${name(r.crawler_id)}: ${r.reason} (${r.amount > 0 ? '+' : ''}${r.amount})`))
    out.push('')
  }

  const moments = i.moments.filter((m) => after(m.created_at, i.since)).sort((a, b) => a.created_at.localeCompare(b.created_at))
  if (moments.length) {
    out.push('**⭐ Moments the audience will remember**')
    moments.forEach((m) => out.push(`- ${m.note || '(a moment the DM forgot to label)'}`))
    out.push('')
  }

  const settled = i.bets.filter((b) => (b.status === 'resolved' || b.status === 'void') && after(b.resolved_at, i.since))
  if (settled.length) {
    out.push('**🎲 Betting results**')
    settled.forEach((b) => {
      if (b.status === 'void') return out.push(`- ${b.question}: voided, stakes returned`)
      const winner = i.options.find((o) => o.id === b.winner_option)?.label ?? '?'
      const winners = new Set(i.wagers.filter((w) => w.bet_id === b.id && w.option_id === b.winner_option).map((w) => name(w.crawler_id)))
      out.push(`- ${b.question} → **${winner}**${winners.size ? ` (paid out: ${[...winners].join(', ')})` : ' (no winners, stakes returned)'}`)
    })
    out.push('')
  }

  const spends = i.ledger.filter((r) => r.kind === 'spend' && r.crawler_id && after(r.created_at, i.since) && r.reason.startsWith('Bought '))
  const sold = i.listings.filter((l) => l.status === 'sold' && after(l.closed_at, i.since))
  if (spends.length || sold.length) {
    out.push('**🛒 Sponsor sales & Exchange activity**')
    spends.forEach((r) => out.push(`- ${name(r.crawler_id)}: ${r.reason.replace(/ on the Exchange$/, '')} (${-r.amount} pts)`))
    sold.forEach((l) => out.push(`- ${name(l.seller_id)} sold ${l.name} to ${name(l.buyer_id)} for ${l.price}`))
    out.push('')
  }

  if (out.length <= 2) out.push('_Nothing was logged in this window. The audience wandered off._')
  return out.join('\n').trimEnd()
}
