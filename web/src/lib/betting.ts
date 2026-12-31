/** The rules of the beta's bets as the page shows them; the database decides (supabase/migrations/0022_beta_bets.sql). */
export const ROUND_LIMIT = 50

export interface Bet {
  user_id: string
  fixture_id: number
  home_goals: number
  away_goals: number
  stake: number
  odds: number
  /** null = not settled, 0 = lost; a postponed match returns the stake. */
  payout: number | null
}

type Odds = { odds_home?: number | null; odds_draw?: number | null; odds_away?: number | null }

export const outcomeOf = (h: number, a: number) => (h > a ? 'H' : h < a ? 'A' : 'D')

/** The current odds of the outcome a score means, null when there are none. */
export const oddsFor = (f: Odds, h: number, a: number) =>
  ({ H: f.odds_home, D: f.odds_draw, A: f.odds_away })[outcomeOf(h, a)] ?? null

/** What a bet returns: for the right winner or draw, and for the exact score (double). Whole numbers, as the database rounds them. */
export function winnings(stake: number, odds: number) {
  const cents = Math.round(odds * 100) * stake
  return { outcome: Math.round(cents / 100), exact: Math.round((cents * 2) / 100) }
}

/** Totals of a round's ticket. `outcome` and `exact` are what it can still return at most, settled bets counted as they ended. */
export function ticket(bets: Bet[]) {
  return bets.reduce((t, b) => {
    const w = winnings(b.stake, b.odds)
    return {
      stake: t.stake + b.stake,
      outcome: t.outcome + (b.payout ?? w.outcome),
      exact: t.exact + (b.payout ?? w.exact),
      open: t.open + (b.payout == null ? 1 : 0),
    }
  }, { stake: 0, outcome: 0, exact: 0, open: 0 })
}

const plural = new Intl.PluralRules('sk')
const number = new Intl.NumberFormat('sk-SK')
/** 1 tutovka, 3 tutovky, 50 tutoviek. */
export const tutovky = (n: number) =>
  `${number.format(n)} ${({ one: 'tutovka', few: 'tutovky' } as Record<string, string>)[plural.select(Math.abs(n))] ?? 'tutoviek'}`
