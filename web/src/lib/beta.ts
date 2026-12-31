// Beta betting data, see supabase/migrations/0022_beta_bets.sql. Only whitelisted players get any rows.
import { useQuery } from '@tanstack/react-query'
import type { Bet } from './betting'
import { type Fixture, useSession } from './data'
import { allRows, must, supabase } from './supabase'

/** Am I on the beta whitelist? */
export function useIsBeta() {
  const userId = useSession()?.user.id
  return useQuery({
    queryKey: ['beta', 'me', userId],
    enabled: !!userId,
    queryFn: async () => (must(await supabase.from('beta_users').select('user_id')) as unknown[]).length > 0,
  })
}

/** The picked matches of all rounds. One that left its round is shown as postponed: its bets are off for good. */
export const useBetaFixtures = () =>
  useQuery({
    queryKey: ['beta', 'fixtures'],
    queryFn: async () => {
      const rows = await allRows<{ gameweek_id: number; fixtures: Fixture }>((from, to) =>
        supabase.from('beta_picks').select('gameweek_id, fixtures(*)').order('fixture_id').range(from, to))
      return rows.map(({ gameweek_id, fixtures: f }): Fixture => (f.gameweek_id === gameweek_id ? f
        : { ...f, gameweek_id, kickoff_time: null, started: false, finished: false, finished_provisional: false }))
        .sort((a, b) => (a.kickoff_time ?? '9').localeCompare(b.kickoff_time ?? '9') || a.id - b.id)
    },
  })

/** My bets, and everybody's on matches that kicked off. */
export const useBets = () =>
  useQuery({
    queryKey: ['beta', 'bets'],
    queryFn: () => allRows<Bet>((from, to) =>
      supabase.from('beta_bets').select('*').order('fixture_id').order('user_id').range(from, to)),
  })

/** Everybody's balance after the settled bets, richest first. */
export const useBetaBoard = () =>
  useQuery({
    queryKey: ['beta', 'board'],
    queryFn: async () => (must(await supabase.rpc('beta_board')) as { user_id: string; balance: number }[])
      .sort((a, b) => b.balance - a.balance),
  })
