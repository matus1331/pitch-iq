import { assertEquals, assertThrows } from 'jsr:@std/assert@1'
import { oddsDay, translateOdds } from './odds.ts'

const now = new Date('2026-12-31T12:00:00Z')
const teams = [{ id: 13, name: 'Leeds' }, { id: 15, name: 'Man City' }, { id: 16, name: 'Man Utd' }, { id: 18, name: "Nott'm Forest" }, { id: 19, name: 'Spurs' }]
const book = (home: string, away: string, h: number, d: number, a: number, key = 'h2h') =>
  ({ markets: [{ key, outcomes: [{ name: away, price: a }, { name: home, price: h }, { name: 'Draw', price: d }] }] })
const match = (home_team: string, away_team: string, bookmakers: unknown[], commence_time = '2027-01-02T15:00:00Z') =>
  ({ home_team, away_team, commence_time, bookmakers })

Deno.test('takes the middle price per outcome, by name and not by order', () => {
  const [h, a] = ['Leeds United', 'Manchester City']
  assertEquals(translateOdds([match(h, a, [book(h, a, 5, 4, 1.6), book(h, a, 5.4, 4.2, 1.5), book(h, a, 90, 4.1, 1.55), book(h, a, 1.01, 1.01, 1.01, 'h2h_lay')])], teams, now),
    [{ team_h: 13, team_a: 15, odds_home: 5.4, odds_draw: 4.1, odds_away: 1.55 }])
})

Deno.test('knows the clubs FPL shortens', () => {
  const ids = (h: string, a: string) => translateOdds([match(h, a, [book(h, a, 2, 3, 4)])], teams, now).map((o) => [o.team_h, o.team_a])
  assertEquals(ids('Manchester United', 'Tottenham Hotspur'), [[16, 19]])
  assertEquals(ids('Nottingham Forest', 'Manchester City'), [[18, 15]])
})

Deno.test('leaves out running matches, unknown teams and matches without odds', () => {
  const [h, a] = ['Leeds United', 'Manchester City']
  assertEquals(translateOdds([
    match(h, a, [book(h, a, 2, 3, 4)], '2026-12-31T11:00:00Z'),
    match('Real Madrid', a, [book('Real Madrid', a, 2, 3, 4)]),
    match(h, a, []),
  ], teams, now), [])
  assertThrows(() => translateOdds({ message: 'quota' }, teams, now))
})

Deno.test('a new odds day starts at 6:00 UTC', () => {
  assertEquals(oddsDay(new Date('2027-01-01T05:59:00Z')), '2026-12-31')
  assertEquals(oddsDay(new Date('2027-01-01T06:00:00Z')), '2027-01-01')
})
