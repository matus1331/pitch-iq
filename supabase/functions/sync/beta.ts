// Beta betting (supabase/migrations/0022_beta_bets.sql): picks six matches a round and settles the bets.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

export interface PickFixture {
  id: number
  gameweek_id: number | null
  kickoff_time: string | null
  team_h: number
  team_a: number
  team_h_score: number | null
  team_a_score: number | null
  started: boolean
  finished: boolean
}
export type BetaResult = { picked: number; settled: number } | { error: string }

/** FPL short names of the clubs that make a match big. */
const BIG = new Set(['ARS', 'CHE', 'LIV', 'MCI', 'MUN', 'TOT'])
/** A club left out for longer than this gets no further push. */
const MAX_WAIT = 6

/**
 * Six matches of a round: two top ones, two of a big club against a smaller one, two without any big club; what is
 * missing is filled up with the next best. The last four slots push clubs that were left out lately, so the same
 * clubs do not come up every round. `last` is the round each club was picked in before.
 */
export function pickSix(all: PickFixture[], round: number, shortName: Map<number, string>, last: Map<number, number>): number[] {
  const points = new Map<number, number[]>()
  const add = (team: number, p: number) => points.set(team, [...(points.get(team) ?? []), p])
  for (const f of all) {
    if (!f.finished || f.team_h_score == null || f.team_a_score == null) continue
    const d = f.team_h_score - f.team_a_score
    add(f.team_h, d > 0 ? 3 : d === 0 ? 1 : 0)
    add(f.team_a, d < 0 ? 3 : d === 0 ? 1 : 0)
  }
  // ponytail: no results in the first round of a season, so everybody is equal there; FPL's team strength could step in.
  const ppg = (t: number) => { const p = points.get(t) ?? []; return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0 }
  const big = (f: PickFixture) => [f.team_h, f.team_a].filter((t) => BIG.has(shortName.get(t) ?? '')).length
  // Good teams (up to 40), close to each other (up to 20).
  const base = (f: PickFixture) => 40 * (ppg(f.team_h) + ppg(f.team_a)) / 6 + 20 * (1 - Math.min(1, Math.abs(ppg(f.team_h) - ppg(f.team_a)) / 2))
  const top = (f: PickFixture) => base(f) + [0, 5, 20][big(f)]
  const wait = (t: number) => Math.min(MAX_WAIT, round - (last.get(t) ?? 0))
  const fresh = (f: PickFixture) => base(f) + 5 * (wait(f.team_h) + wait(f.team_a))

  const left = all.filter((f) => f.gameweek_id === round && f.kickoff_time && !f.started)
  const out: number[] = []
  const take = (n: number, score: (f: PickFixture) => number, ok: (f: PickFixture) => boolean = () => true) => {
    for (const f of left.filter((f) => ok(f) && !out.includes(f.id)).sort((a, b) => score(b) - score(a) || a.id - b.id).slice(0, n)) out.push(f.id)
  }
  take(2, top)
  take(2, fresh, (f) => big(f) === 1)
  take(2, fresh, (f) => big(f) === 0)
  take(6 - out.length, fresh)
  return out
}

function must<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error
  return (r.data ?? []) as T
}

/** Never throws, so the rest of the sync does not depend on it. */
export async function syncBeta(db: SupabaseClient, now = new Date()): Promise<BetaResult> {
  try {
    const settled = must<number>(await db.rpc('beta_settle'))
    // The six are chosen once, as soon as the round becomes the next one, and only before its first kickoff.
    const [next] = must(await db.from('gameweeks').select('id').eq('is_next', true)) as { id: number }[]
    if (!next) return { picked: 0, settled }
    const old = must(await db.from('beta_picks').select('fixture_id, gameweek_id')) as { fixture_id: number; gameweek_id: number }[]
    if (old.some((p) => p.gameweek_id === next.id)) return { picked: 0, settled }
    const fixtures = must(await db.from('fixtures')
      .select('id, gameweek_id, kickoff_time, team_h, team_a, team_h_score, team_a_score, started, finished')) as PickFixture[]
    if (fixtures.some((f) => f.gameweek_id === next.id && f.kickoff_time && (f.started || Date.parse(f.kickoff_time) <= now.getTime()))) {
      return { picked: 0, settled }
    }
    const teams = must(await db.from('teams').select('id, short_name')) as { id: number; short_name: string }[]
    const last = new Map<number, number>()
    for (const p of old) {
      const f = fixtures.find((x) => x.id === p.fixture_id)
      for (const t of f ? [f.team_h, f.team_a] : []) last.set(t, Math.max(last.get(t) ?? 0, p.gameweek_id))
    }
    // A match picked before and moved here since keeps its first round.
    const used = new Set(old.map((p) => p.fixture_id))
    const ids = pickSix(fixtures.filter((f) => f.gameweek_id !== next.id || !used.has(f.id)), next.id, new Map(teams.map((t) => [t.id, t.short_name])), last)
    if (ids.length) must(await db.from('beta_picks').insert(ids.map((fixture_id) => ({ fixture_id, gameweek_id: next.id }))))
    return { picked: ids.length, settled }
  } catch (e) {
    return { error: e instanceof Error ? e.message : JSON.stringify(e) }
  }
}
