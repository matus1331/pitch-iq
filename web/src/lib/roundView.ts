import type { Fixture } from './data'
import { tipState } from './tipState'

/** Fixtures of the chosen round, plus postponed ones (FPL gives them no round). */
export function splitRound<T extends Pick<Fixture, 'gameweek_id'>>(all: T[], gw: number | undefined) {
  return {
    round: all.filter((f) => f.gameweek_id === gw),
    postponed: all.filter((f) => f.gameweek_id == null),
  }
}

/**
 * The round a page opens with. `options` is the current round and the next one: the current stays until all its
 * matches are over and scored for good. A match without a date, or moved behind the start of the next round, is not waited for.
 */
export function defaultRound(all: Pick<Fixture, 'gameweek_id' | 'kickoff_time' | 'finished'>[], [current, next]: number[]): number | undefined {
  if (next == null) return current
  const dated = all.flatMap((f) => (f.kickoff_time ? [{ ...f, at: Date.parse(f.kickoff_time) }] : []))
  const nextStart = Math.min(...dated.filter((f) => f.gameweek_id === next).map((f) => f.at))
  return dated.some((f) => f.gameweek_id === current && !f.finished && f.at < nextStart) ? current : next
}

/**
 * A round in the order a player needs it: what can still be tipped (next kickoff first), what is being played,
 * then the scored matches with the latest on top. Matches without a date go to `undated`.
 */
export function groupRound<T extends Parameters<typeof tipState>[0]>(round: T[], now: number) {
  const by = (s: ReturnType<typeof tipState>) => round.filter((f) => tipState(f, new Date(now)) === s)
  return { open: by('open'), live: by('locked'), done: by('scored').reverse(), undated: by('postponed') }
}

export type RoundTab = 'open' | 'live' | 'done' | 'postponed'

/** The tab a round opens with: matches still waiting for my tip, else those being played, else the first that has any. */
export function firstTab(count: Record<RoundTab, number>, untipped: number): RoundTab {
  if (untipped > 0) return 'open'
  return (['live', 'open', 'done', 'postponed'] as const).find((t) => count[t] > 0) ?? 'open'
}
