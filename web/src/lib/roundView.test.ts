import { describe, expect, it } from 'vitest'
import { defaultRound, groupRound, splitRound } from './roundView'

const f = (id: number, gameweek_id: number | null, started = false) => ({ id, gameweek_id, started })

describe('splitRound', () => {
  it('keeps postponed matches (no round) visible next to the chosen round', () => {
    const all = [f(1, 11), f(2, 12), f(3, null)]
    expect(splitRound(all, 11)).toEqual({ round: [f(1, 11)], postponed: [f(3, null)] })
  })
})

describe('defaultRound', () => {
  it('picks the first round with a match still to tip', () => {
    expect(defaultRound([f(1, 10, true), f(2, 11)], [10, 11])).toBe(11)
  })
  it('falls back to the first round', () => {
    expect(defaultRound([f(1, 10, true)], [10, 11])).toBe(10)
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
