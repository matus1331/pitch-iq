import { describe, expect, it } from 'vitest'
import { badgesOf, funFacts, hitRates, percent, placeName, runningPlace, type ScoredTip, seasonLabel } from './playerStats'

let id = 0
/** A tip and the real score; points follow the app's rules. */
const tip = (tipped: [number, number], real: [number, number], over: Partial<ScoredTip> = {}): ScoredTip => {
  const exact = tipped[0] === real[0] && tipped[1] === real[1]
  const right = Math.sign(tipped[0] - tipped[1]) === Math.sign(real[0] - real[1])
  id++
  return {
    comp: 'pl', user_id: 'me', fixture_id: id, kind: 'exact', outcome: null, home_goals: tipped[0], away_goals: tipped[1],
    team_h_score: real[0], team_a_score: real[1], points: exact ? 6 : right ? 3 : 0, gameweek_id: 1,
    kickoff_time: new Date(Date.UTC(2026, 9, 1, id)).toISOString(), team_h: 1, team_a: 2, ...over,
  }
}
const old = (outcome: 'H' | 'D' | 'A', points: number) => tip([0, 0], [0, 0], { kind: '1x2', outcome, home_goals: null, away_goals: null, points })

describe('hitRates', () => {
  it('splits tips on a winner from tips on a draw and leaves 1/X/2 tips out of exact scores', () => {
    const r = hitRates([tip([2, 1], [2, 1]), tip([1, 0], [3, 0]), tip([1, 0], [0, 0]), tip([1, 1], [0, 0]), old('D', 3), old('H', 0)])
    expect(r).toEqual({ all: { hits: 4, of: 6 }, exact: { hits: 1, of: 4 }, winner: { hits: 2, of: 4 }, draw: { hits: 2, of: 2 } })
  })
  it('has no percentage without tips', () => {
    expect(percent(hitRates([]).draw)).toBeNull()
    expect(percent({ hits: 1, of: 3 })).toBe(33)
  })
})

describe('funFacts', () => {
  it('finds the streak by kickoff, the best round, the favourite score and the club read best', () => {
    const tips = [
      tip([2, 1], [2, 1]), tip([2, 1], [1, 0]), tip([0, 1], [1, 0], { gameweek_id: 2 }), tip([2, 1], [3, 0], { gameweek_id: 2 }),
    ]
    expect(funFacts([...tips].reverse())).toEqual({
      streak: 2, bestRound: { comp: 'pl', gw: 1, points: 9 }, score: { text: '2:1', n: 3 },
      club: { comp: 'pl', team: 1, hits: 3, of: 4 },
    })
  })
  it('is empty for a player without tips', () => {
    expect(funFacts([])).toEqual({ streak: 0, bestRound: null, score: null, club: null })
  })
})

describe('badgesOf', () => {
  const of = (tips: ScoredTip[], gws = [1]) => Object.fromEntries(badgesOf('me', tips, new Set(gws), null).map((b) => [b.id, b]))
  it('gives tiers at their thresholds', () => {
    const n = (k: number) => of(Array.from({ length: k }, () => tip([1, 0], [1, 0]))).exact.tier
    expect([4, 5, 15, 35].map(n)).toEqual([0, 1, 2, 3])
  })
  it('counts a won round only once it is over, a shared first place included', () => {
    const tips = [tip([1, 0], [1, 0]), tip([1, 0], [1, 0], { user_id: 'other' }), tip([1, 0], [1, 0], { gameweek_id: 2 })]
    expect(of(tips).winner.value).toBe(1)
    expect(of([...tips, tip([1, 0], [1, 0], { user_id: 'other' })]).winner.value).toBe(0)
  })
  it('does not mix the rounds of the two competitions', () => {
    expect(of([tip([1, 0], [1, 0]), tip([1, 0], [1, 0], { comp: 'cl' })]).round.value).toBe(1)
  })
  it('has the duel badge only while duels are on', () => {
    expect(of([]).duels).toBeUndefined()
    expect(badgesOf('me', [], new Set(), 1).find((b) => b.id === 'duels')).toMatchObject({ tier: 1 })
  })
})

describe('runningPlace', () => {
  it('ranks one competition and tells the gap to the top', () => {
    const all = [tip([1, 0], [2, 0]), tip([1, 0], [1, 0], { user_id: 'other' }), tip([1, 0], [1, 0], { comp: 'cl' })]
    expect(runningPlace(all, 'pl', 'me')).toEqual({ comp: 'pl', season: 2026, rank: 2, players: 2, points: 3, gap: 3 })
    expect(runningPlace(all, 'pl', 'other')).toMatchObject({ rank: 1, gap: 3 })
    expect(runningPlace(all, 'cl', 'other')).toBeNull()
  })
  it('spring belongs to the season that started the year before', () => {
    expect(runningPlace([tip([1, 0], [1, 0], { kickoff_time: '2027-05-23T14:00:00Z' })], 'pl', 'me')?.season).toBe(2026)
  })
})

describe('names', () => {
  it('writes seasons and places in words', () => {
    expect([seasonLabel(2026), seasonLabel(2099)]).toEqual(['2026/27', '2099/00'])
    expect([placeName('pl', 1), placeName('cl', 1), placeName('pl', 5)]).toEqual(['Majster', 'Víťaz Ligy majstrov', '5. miesto'])
  })
})
