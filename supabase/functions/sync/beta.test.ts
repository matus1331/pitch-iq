import { assert, assertEquals } from 'jsr:@std/assert@1'
import { type PickFixture, pickSix } from './beta.ts'

const NAMES = ['ARS', 'CHE', 'LIV', 'MCI', 'MUN', 'TOT', 'AVL', 'BHA', 'BOU', 'BRE', 'COV', 'CRY', 'EVE', 'FUL', 'HUL', 'IPS', 'LEE', 'NEW', 'NFO', 'SUN']
const names = new Map(NAMES.map((n, i) => [i + 1, n]))
const id = (n: string) => NAMES.indexOf(n) + 1
const match = (n: number, round: number, h: string, a: string, over: Partial<PickFixture> = {}): PickFixture => ({
  id: n, gameweek_id: round, kickoff_time: '2027-01-10T15:00:00Z', team_h: id(h), team_a: id(a),
  team_h_score: null, team_a_score: null, started: false, finished: false, ...over,
})
const round = (over: Partial<PickFixture> = {}) => [
  match(1, 20, 'ARS', 'CHE', over), match(2, 20, 'LIV', 'MCI', over), match(3, 20, 'MUN', 'SUN', over), match(4, 20, 'IPS', 'TOT', over),
  match(5, 20, 'AVL', 'BHA', over), match(6, 20, 'BOU', 'BRE', over), match(7, 20, 'COV', 'CRY', over), match(8, 20, 'EVE', 'FUL', over),
  match(9, 20, 'HUL', 'LEE', over), match(10, 20, 'NEW', 'NFO', over),
]
const bigs = (ids: number[], all: PickFixture[]) => ids.map((i) => all.find((f) => f.id === i)!)
  .map((f) => [f.team_h, f.team_a].filter((t) => t <= 6).length).sort().join('')

Deno.test('beta: two top matches, two big against small, two without a big club', () => {
  const all = round()
  const ids = pickSix(all, 20, names, new Map())
  assertEquals(new Set(ids).size, 6)
  assertEquals(bigs(ids, all), '001122')
})

Deno.test('beta: clubs left out lately come first', () => {
  const last = new Map(names.keys().map((t) => [t, 19]))
  for (const n of ['COV', 'CRY', 'EVE', 'FUL']) last.set(id(n), 14)
  const ids = pickSix(round(), 20, names, last)
  assert(ids.includes(7) && ids.includes(8))
})

Deno.test('beta: missing kinds are filled up, a short round gives what it has', () => {
  assertEquals(pickSix(round().slice(4), 20, names, new Map()).length, 6)
  assertEquals(pickSix(round().slice(0, 4), 20, names, new Map()).length, 4)
})

Deno.test('beta: matches without a date or already running are left out', () => {
  assertEquals(pickSix(round({ kickoff_time: null }), 20, names, new Map()), [])
  assertEquals(pickSix(round({ started: true }), 20, names, new Map()), [])
})
