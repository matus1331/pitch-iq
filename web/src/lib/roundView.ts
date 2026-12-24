import { tipState } from './tipState'

interface F { gameweek_id: number | null; started: boolean }

/** Fixtures of the chosen round, plus postponed ones (FPL gives them no round). */
export function splitRound<T extends F>(all: T[], gw: number | undefined) {
  return {
    round: all.filter((f) => f.gameweek_id === gw),
    postponed: all.filter((f) => f.gameweek_id == null),
  }
}

/** First round that still has a match to tip, else the first one. */
export function defaultRound(all: F[], options: number[]): number | undefined {
  return options.find((o) => all.some((f) => f.gameweek_id === o && !f.started)) ?? options[0]
}

/**
 * A round in the order a player needs it: what can still be tipped (next kickoff first), what is being played,
 * then the scored matches with the latest on top. Matches without a date go to `undated`.
 */
export function groupRound<T extends Parameters<typeof tipState>[0]>(round: T[], now: number) {
  const by = (s: ReturnType<typeof tipState>) => round.filter((f) => tipState(f, new Date(now)) === s)
  return { open: by('open'), live: by('locked'), done: by('scored').reverse(), undated: by('postponed') }
}
