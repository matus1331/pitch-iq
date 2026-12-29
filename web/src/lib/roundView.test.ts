import { describe, expect, it } from 'vitest'
import { defaultRound, firstTab, groupRound, splitRound } from './roundView'

const f = (id: number, gameweek_id: number | null, started = false) => ({ id, gameweek_id, started })

describe('splitRound', () => {
  it('keeps postponed matches (no round) visible next to the chosen round', () => {
    const all = [f(1, 11), f(2, 12), f(3, null)]
    expect(splitRound(all, 11)).toEqual({ round: [f(1, 11)], postponed: [f(3, null)] })
  })
})

describe('defaultRound', () => {
  const day = (n: number) => `2026-12-${n}T20:00:00Z`
  const m = (gameweek_id: number, kickoff_time: string | null, finished = false) => ({ gameweek_id, kickoff_time, finished })
  it('stays on the current round while its last match is played or waits for the final points', () => {
    expect(defaultRound([m(12, day(20), true), m(12, day(21)), m(13, day(26))], [12, 13])).toBe(12)
  })
  it('moves to the next round once every match is over and scored', () => {
    expect(defaultRound([m(12, day(20), true), m(12, day(21), true), m(13, day(26))], [12, 13])).toBe(13)
  })
  it('does not wait for a match without a date or moved behind the start of the next round', () => {
    expect(defaultRound([m(12, day(20), true), m(12, null), m(12, day(28)), m(13, day(26))], [12, 13])).toBe(13)
  })
  it('with one round on offer it is that one, without rounds none', () => {
    expect(defaultRound([m(38, day(20), true)], [38])).toBe(38)
    expect(defaultRound([], [])).toBeUndefined()
  })
})

describe('firstTab', () => {
  const g = (open: number, live: number, done: number, postponed = 0) => ({ open, live, done, postponed })
  it('a match still without my tip comes first, then the ones being played', () => {
    expect(firstTab(g(3, 1, 6), 1)).toBe('open')
    expect(firstTab(g(3, 1, 6), 0)).toBe('live')
    expect(firstTab(g(3, 0, 6), 0)).toBe('open')
    expect(firstTab(g(0, 0, 10, 1), 0)).toBe('done')
    expect(firstTab(g(0, 0, 0, 1), 0)).toBe('postponed')
  })
})

describe('groupRound', () => {
  const now = Date.parse('2026-12-20T16:00:00Z')
  const m = (id: number, kickoff_time: string | null, finished_provisional = false) => ({ id, kickoff_time, finished_provisional })
  it('puts matches still to tip first and the latest result on top of the played ones', () => {
    const g = groupRound([
      m(1, '2026-12-19T12:30:00Z', true), m(2, '2026-12-19T15:00:00Z', true), m(3, '2026-12-20T15:00:00Z'),
      m(4, '2026-12-20T16:30:00Z'), m(5, '2026-12-21T20:00:00Z'), m(6, null),
    ], now)
    expect(Object.values(g).map((l) => l.map((f) => f.id))).toEqual([[4, 5], [3], [2, 1], [6]])
  })
})
