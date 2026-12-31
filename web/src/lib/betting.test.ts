import { expect, test } from 'vitest'
import { type Bet, oddsFor, ticket, tutovky, winnings } from './betting'

const bet = (over: Partial<Bet>): Bet => ({ user_id: 'a', fixture_id: 1, home_goals: 1, away_goals: 2, stake: 20, odds: 1.8, payout: null, ...over })

test('the right outcome pays stake times odds, the exact score double', () => {
  expect(winnings(20, 1.8)).toEqual({ outcome: 36, exact: 72 })
  expect(winnings(30, 3.5)).toEqual({ outcome: 105, exact: 210 })
  // 1.15 * 10 is 11.499… in floating point; the database says 12.
  expect(winnings(10, 1.15)).toEqual({ outcome: 12, exact: 23 })
})

test('the score decides whose odds count', () => {
  const f = { odds_home: 1.5, odds_draw: 4, odds_away: 6 }
  expect([oddsFor(f, 2, 0), oddsFor(f, 1, 1), oddsFor(f, 0, 1)]).toEqual([1.5, 4, 6])
  expect(oddsFor({}, 1, 0)).toBeNull()
})

test('a ticket adds up open bets, settled ones count as they ended', () => {
  expect(ticket([bet({}), bet({ stake: 30, odds: 3.5 })])).toEqual({ stake: 50, outcome: 141, exact: 282, open: 2 })
  expect(ticket([bet({ payout: 0 }), bet({ stake: 30, odds: 3.5 })])).toEqual({ stake: 50, outcome: 105, exact: 210, open: 1 })
})

test('the currency is declined', () => {
  expect([1, 3, 5, 0].map(tutovky)).toEqual(['1 tutovka', '3 tutovky', '5 tutoviek', '0 tutoviek'])
})
