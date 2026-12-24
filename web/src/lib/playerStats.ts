// Everything the profile shows about a player's result tips: statistics, badges and the running season.
import { rankRows, tipStats, type TipResult, totals } from './standings'

export type Comp = 'pl' | 'cl'
export const COMP_NAME: Record<Comp, string> = { pl: 'Premier League', cl: 'Liga majstrov' }

export interface ScoredTip extends TipResult {
  comp: Comp
  fixture_id: number
  outcome: 'H' | 'D' | 'A' | null
  kickoff_time: string | null
  team_h: number
  team_a: number
}

export interface SeasonResult {
  /** The year it started: 2026 = 2026/27. */
  season: number
  competition: Comp
  user_id: string
  rank: number
  players: number
  points: number
  exact: number
  tips: number
}

export const seasonLabel = (season: number) => `${season}/${String((season + 1) % 100).padStart(2, '0')}`
const seasonOf = (iso: string) => { const d = new Date(iso); return d.getUTCFullYear() - (d.getUTCMonth() < 6 ? 1 : 0) }

const PLACES: Record<Comp, string[]> = {
  pl: ['Majster', 'Vicemajster', 'Tretie miesto'],
  cl: ['Víťaz Ligy majstrov', 'Druhé miesto', 'Tretie miesto'],
}
export const placeName = (comp: Comp, rank: number) => PLACES[comp][rank - 1] ?? `${rank}. miesto`

const hit = (t: ScoredTip) => (t.points ?? 0) > 0
const isExact = (t: ScoredTip) => t.kind === 'exact' && t.home_goals === t.team_h_score && t.away_goals === t.team_a_score
const tippedDraw = (t: ScoredTip) => (t.kind === '1x2' ? t.outcome === 'D' : t.home_goals === t.away_goals)

export interface Rate { hits: number; of: number }
const rate = (tips: ScoredTip[], ok: (t: ScoredTip) => boolean): Rate => ({ hits: tips.filter(ok).length, of: tips.length })
export const percent = (r: Rate) => (r.of ? Math.round((r.hits / r.of) * 100) : null)

/** Hit rates of any set of tips: one player's, or everybody's to compare with. */
export function hitRates(tips: ScoredTip[]) {
  return {
    all: rate(tips, hit),
    exact: rate(tips.filter((t) => t.kind === 'exact'), isExact),
    winner: rate(tips.filter((t) => !tippedDraw(t)), hit),
    draw: rate(tips.filter(tippedDraw), hit),
  }
}

/** The highest entry; the first one wins a tie. */
function top<K>(counts: Map<K, number>): { key: K; n: number } | null {
  let best: { key: K; n: number } | null = null
  for (const [key, n] of counts) if (!best || n > best.n) best = { key, n }
  return best
}
function sumBy<K>(tips: ScoredTip[], key: (t: ScoredTip) => K, value: (t: ScoredTip) => number) {
  const m = new Map<K, number>()
  for (const t of tips) m.set(key(t), (m.get(key(t)) ?? 0) + value(t))
  return m
}
const roundKey = (t: ScoredTip) => `${t.comp}:${t.gameweek_id}`

/** Right tips in a row, in the order the matches kicked off. */
function bestStreak(tips: ScoredTip[]) {
  let run = 0, best = 0
  for (const t of [...tips].sort((a, b) => (a.kickoff_time ?? '').localeCompare(b.kickoff_time ?? '') || a.fixture_id - b.fixture_id)) {
    run = hit(t) ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

/** Fewer tips on a club than this say nothing about reading it well. */
const MIN_CLUB_TIPS = 4

export function funFacts(tips: ScoredTip[]) {
  const round = top(sumBy(tips, roundKey, (t) => t.points ?? 0))
  const score = top(sumBy(tips.filter((t) => t.kind === 'exact'), (t) => `${t.home_goals}:${t.away_goals}`, () => 1))
  const clubs = new Map<string, { comp: Comp; team: number } & Rate>()
  for (const t of tips) for (const team of [t.team_h, t.team_a]) {
    const c = clubs.get(`${t.comp}:${team}`) ?? { comp: t.comp, team, hits: 0, of: 0 }
    clubs.set(`${t.comp}:${team}`, c)
    c.of++
    if (hit(t)) c.hits++
  }
  const club = [...clubs.values()].filter((c) => c.of >= MIN_CLUB_TIPS && c.hits > 0)
    .sort((a, b) => b.hits / b.of - a.hits / a.of || b.of - a.of)[0]
  const [comp, gw] = round ? round.key.split(':') : []
  return {
    streak: bestStreak(tips),
    bestRound: round && round.n > 0 ? { comp: comp as Comp, gw: Number(gw), points: round.n } : null,
    score: score && { text: score.key, n: score.n },
    club: club ?? null,
  }
}

export type BadgeId = 'exact' | 'streak' | 'draws' | 'round' | 'goals' | 'winner' | 'regular' | 'europe' | 'duels'
export interface Badge {
  id: BadgeId
  name: string
  about: string
  value: number
  /** What bronze, silver and gold take. */
  tiers: [number, number, number]
  /** 0 = not earned yet, 1 bronze, 2 silver, 3 gold. */
  tier: number
}

/** Badges of the running season, always computed from the tips, so nothing has to be stored or can drift. */
export function badgesOf(userId: string, all: ScoredTip[], finishedGws: Set<number>, duelsWon: number | null): Badge[] {
  const tips = all.filter((t) => t.user_id === userId)
  const exact = tips.filter(isExact)
  // Premier League rounds that are over and in which nobody had more IQ (a shared first place counts).
  const byRound = new Map<number, Map<string, number>>()
  for (const t of all) {
    if (t.comp !== 'pl' || t.gameweek_id == null || !finishedGws.has(t.gameweek_id)) continue
    const r = byRound.get(t.gameweek_id) ?? new Map<string, number>()
    byRound.set(t.gameweek_id, r.set(t.user_id, (r.get(t.user_id) ?? 0) + (t.points ?? 0)))
  }
  const won = [...byRound.values()].filter((r) => (r.get(userId) ?? 0) > 0 && r.get(userId) === Math.max(...r.values())).length

  const badge = (id: BadgeId, name: string, about: string, value: number, tiers: Badge['tiers']): Badge =>
    ({ id, name, about, value, tiers, tier: tiers.filter((n) => value >= n).length })
  return [
    badge('exact', 'Presná muška', 'Presné výsledky', exact.length, [5, 15, 35]),
    badge('streak', 'V laufe', 'Trafené tipy po sebe', bestStreak(tips), [4, 7, 10]),
    badge('winner', 'Víťaz kola', 'Kolá PL s najviac IQ', won, [1, 4, 10]),
    badge('draws', 'Kráľ remíz', 'Trafené remízy', tips.filter((t) => tippedDraw(t) && hit(t)).length, [3, 8, 15]),
    badge('round', 'Kanonier', 'Presné výsledky v jednom kole', top(sumBy(exact, roundKey, () => 1))?.n ?? 0, [2, 3, 4]),
    badge('goals', 'Gólová hostina', 'Presné výsledky so 4 a viac gólmi', exact.filter((t) => t.team_h_score! + t.team_a_score! >= 4).length, [1, 3, 6]),
    badge('regular', 'Vytrvalec', 'Vyhodnotené tipy', tips.length, [50, 150, 300]),
    badge('europe', 'Európan', 'Trafené tipy v LM', tips.filter((t) => t.comp === 'cl' && hit(t)).length, [10, 30, 60]),
    ...(duelsWon == null ? [] : [badge('duels', 'Duelant', 'Vyhraté duely', duelsWon, [1, 5, 15])]),
  ]
}

/** The player's place in the season being played, ranked like Tabuľky; null without a scored tip in it. */
export function runningPlace(all: ScoredTip[], comp: Comp, userId: string) {
  const tips = all.filter((t) => t.comp === comp && t.gameweek_id != null)
  const st = tipStats(tips, null)
  const rows = tips.map((t) => ({ user_id: t.user_id, nickname: '', gameweek_id: t.gameweek_id!, points: t.points ?? 0 }))
  const ranked = rankRows(totals(rows, [...st.keys()].map((id) => ({ id, nickname: id })), null)
    .map((r) => ({ ...r, exact: st.get(r.user_id)?.exact, avgError: st.get(r.user_id)?.avgError })))
  const mine = ranked.find((r) => r.user_id === userId)
  if (!mine) return null
  const latest = tips.reduce((m, t) => (t.kickoff_time && t.kickoff_time > m ? t.kickoff_time : m), '')
  const second = ranked.find((r) => r.user_id !== userId)
  return {
    comp, season: seasonOf(latest), rank: mine.rank, players: ranked.length, points: mine.points,
    /** IQ ahead of the best other player when leading, else IQ behind the leader. */
    gap: mine.rank === 1 ? mine.points - (second?.points ?? 0) : ranked[0].points - mine.points,
  }
}
