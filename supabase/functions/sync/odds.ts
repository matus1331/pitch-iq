import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

// The only file that knows the-odds-api.com. One request (all listed matches, one market, one region) = 1 credit of 500 a month.
const URL = 'https://api.the-odds-api.com/v4/sports/soccer_epl/odds?regions=eu&markets=h2h&oddsFormat=decimal&apiKey='

// deno-lint-ignore no-explicit-any
type Json = any
export interface Odds { team_h: number; team_a: number; odds_home: number; odds_draw: number; odds_away: number }
export type OddsResult = { updated: number } | { skipped: true } | { error: string }

/** FPL names that are not the beginning of the full club name (Leeds → Leeds United needs no entry). */
const FULL_NAME: Record<string, string> = {
  'Man City': 'Manchester City', 'Man Utd': 'Manchester United', "Nott'm Forest": 'Nottingham Forest',
  Spurs: 'Tottenham Hotspur', Wolves: 'Wolverhampton Wanderers', 'Sheffield Utd': 'Sheffield United',
}

function median(list: number[]): number {
  const s = [...list].sort((a, b) => a - b), mid = s.length >> 1
  return Math.round((s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2) * 100) / 100
}

/** The middle price of all bookmakers per match. Running matches are left out: their odds follow the score. */
export function translateOdds(body: unknown, teams: { id: number; name: string }[], now = new Date()): Odds[] {
  if (!Array.isArray(body)) throw new Error('no match list in the answer')
  const idOf = (name: string) => teams.find((t) => name.startsWith(FULL_NAME[t.name] ?? t.name))?.id
  const out: Odds[] = []
  for (const m of body as Json[]) {
    if (!(Date.parse(m.commence_time) > now.getTime())) continue
    const team_h = idOf(m.home_team), team_a = idOf(m.away_team)
    if (team_h == null || team_a == null) { console.warn('odds: unknown team', m.home_team, m.away_team); continue }
    const markets: Json[] = (m.bookmakers ?? []).flatMap((b: Json) => (b.markets ?? []).filter((x: Json) => x.key === 'h2h'))
    const price = (name: string) => markets.map((x) => x.outcomes?.find((o: Json) => o.name === name)?.price).filter((p) => p > 1)
    const [h, d, a] = [price(m.home_team), price('Draw'), price(m.away_team)]
    if (!h.length || !d.length || !a.length) continue
    out.push({ team_h, team_a, odds_home: median(h), odds_draw: median(d), odds_away: median(a) })
  }
  return out
}

/** A new odds day starts at 6:00 UTC, so the morning brings fresh odds. */
export const oddsDay = (now: Date) => new Date(now.getTime() - 6 * 3600e3).toISOString().slice(0, 10)

async function fetchOdds(key: string): Promise<unknown> {
  // Network errors quote the address, and the key is in it: never pass them on.
  const res = await fetch(URL + encodeURIComponent(key), { signal: AbortSignal.timeout(10_000) })
    .catch(() => { throw new Error('the-odds-api: no answer') })
  if (!res.ok) {
    await res.body?.cancel()
    throw new Error(`the-odds-api → ${res.status}`)
  }
  return res.json()
}

function must<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error
  return (r.data ?? []) as T
}

/** Asks for the odds once a day, however often the sync runs. Never throws, so the rest of the sync does not depend on it. */
export async function syncOdds(db: SupabaseClient, key: string | undefined, now = new Date(), fetcher = fetchOdds): Promise<OddsResult> {
  if (!key) return { skipped: true }
  try {
    // Claimed before the request and in one step: neither a failure nor a parallel run can spend credits over and over.
    // ponytail: after a failure the old odds stay until the next day; add a retry if that happens often.
    const day = oddsDay(now)
    const claimed = must(await db.from('app_config').update({ value: day }).eq('key', 'odds_day').lt('value', day).select('key'))
    if (!claimed.length) return { skipped: true }

    const odds = translateOdds(await fetcher(key), must(await db.from('teams').select('id, name')), now)
    const ids: number[] = []
    for (const { team_h, team_a, ...prices } of odds) {
      const rows = must(await db.from('fixtures').update(prices)
        .eq('team_h', team_h).eq('team_a', team_a).eq('started', false).select('id'))
      ids.push(...rows.map((r) => r.id))
    }
    // Matches no longer listed (postponed, or last season's under a reused id) lose their old odds.
    if (ids.length) {
      must(await db.from('fixtures').update({ odds_home: null, odds_draw: null, odds_away: null })
        .eq('started', false).not('odds_home', 'is', null).not('id', 'in', `(${ids.join(',')})`))
    }
    return { updated: ids.length }
  } catch (e) {
    return { error: e instanceof Error ? e.message : JSON.stringify(e) }
  }
}
