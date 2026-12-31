import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { type CardTeam, goals, MatchCard, Odds, oddsFmt, ScoreInputs } from '@/components/MatchTipCard'
import { type Bet, oddsFor, outcomeOf, ROUND_LIMIT, tutovky, winnings } from '@/lib/betting'
import type { Fixture, Profile } from '@/lib/data'
import { errorText, supabase } from '@/lib/supabase'
import { tipState } from '@/lib/tipState'

/** The match card of the beta: the same score tip, plus a stake on it. */
export function BetCard({ fixture, home, away, mine, others, profiles, userId, free, onSaved }: {
  fixture: Fixture
  home: CardTeam
  away: CardTeam
  mine: Bet | undefined
  others: Bet[]
  profiles: Map<string, Profile>
  userId: string
  /** What I may put on this match: the rest of the round's limit or of my balance, this match's stake included. */
  free: number
  onSaved: () => void
}) {
  const state = tipState(fixture)
  const [h, setH] = useState(mine?.home_goals.toString() ?? '')
  const [a, setA] = useState(mine?.away_goals.toString() ?? '')
  const [s, setS] = useState(mine?.stake.toString() ?? '')
  const [error, setError] = useState<string | null>(null)

  // A failed save must not repeat itself, and a new try starts clean.
  const edit = (set: (v: string) => void) => (v: string) => { setError(null); set(v) }
  const [hg, ag] = [goals(h), goals(a)]
  const stake = /^\d{1,3}$/.test(s) && Number(s) > 0 ? Number(s) : null
  const scored = hg != null && ag != null
  const changed = !mine || mine.home_goals !== hg || mine.away_goals !== ag || mine.stake !== stake
  // The saved bet keeps its odds; a changed one takes today's.
  const odds = !scored ? null : changed ? oddsFor(fixture, hg, ag) : mine!.odds
  const noOdds = fixture.odds_home == null || fixture.odds_draw == null || fixture.odds_away == null
  const ready = state === 'open' && changed && scored && stake != null && stake <= free && odds != null
  const win = stake != null && odds != null ? winnings(stake, odds) : null

  async function save() {
    setError(null)
    const { error } = await supabase.from('beta_bets')
      .upsert({ user_id: userId, fixture_id: fixture.id, home_goals: hg, away_goals: ag, stake })
    if (error) return setError(errorText(error))
    toast.success(`Stávka uložená: ${home.short_name} – ${away.short_name}`, { id: `bet-${fixture.id}` })
    onSaved()
  }
  async function cancel() {
    setError(null)
    const { error } = await supabase.from('beta_bets').delete().eq('user_id', userId).eq('fixture_id', fixture.id)
    if (error) return setError(errorText(error))
    setH(''); setA(''); setS('')
    toast.success(`Stávka zrušená: ${home.short_name} – ${away.short_name}`, { id: `bet-${fixture.id}` })
    onSaved()
  }

  // A complete bet saves itself, like a tip.
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(save, 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hg, ag, stake, ready])

  return (
    <MatchCard fixture={fixture} home={home} away={away} note={state === 'scored' ? ' · koniec' : ''}>
      {state === 'open' && <Odds fixture={fixture} home={home} away={away} picked={scored ? outcomeOf(hg, ag) : null} />}
      <div className="p-4">
        {state === 'open' ? (
          noOdds && !mine ? <p className="text-center text-sm text-neutral-600">Kurzy zatiaľ nie sú vypísané. Staviť sa bude dať, keď pribudnú.</p> : (
            <>
              <form className="flex flex-wrap items-end justify-center gap-x-6 gap-y-3" onSubmit={(e) => { e.preventDefault(); if (ready) save() }}>
                <div className="flex items-center gap-3">
                  <ScoreInputs home={home} away={away} h={h} a={a} setH={edit(setH)} setA={edit(setA)} />
                </div>
                <label className="flex items-center gap-2 text-sm text-neutral-600">
                  Vklad
                  <input inputMode="numeric" type="number" min={1} max={ROUND_LIMIT} value={s} onChange={(e) => edit(setS)(e.target.value)}
                    aria-label={`Vklad na zápas ${home.name} – ${away.name}`}
                    className="scoreboard h-14 w-20 rounded-lg border-2 border-neutral-300 text-center text-3xl text-neutral-900" />
                </label>
              </form>
              <div className="mt-3 min-h-10 text-center text-sm" aria-live="polite">
                {error ? <p className="text-red-700">{error}</p>
                  : stake != null && stake > free ? <p className="text-red-700">Na tento zápas môžeš dať najviac {tutovky(free)}.</p>
                  : win ? <p>Výhra <b>{win.outcome}</b>, pri presnom skóre <b>{tutovky(win.exact)}</b></p>
                  : <p className="text-neutral-500">Zadaj výsledok a vklad, stávka sa uloží sama.</p>}
                {mine && (
                  <p className="text-neutral-600">
                    Uložené: <b>{mine.home_goals}:{mine.away_goals}</b>, {tutovky(mine.stake)} v kurze {oddsFmt.format(mine.odds)} ·{' '}
                    <button type="button" onClick={cancel} className="py-1 font-semibold underline underline-offset-4">Zrušiť stávku</button>
                  </p>
                )}
              </div>
            </>
          )
        ) : state === 'postponed' ? (
          mine && <p className="text-center text-sm">Tvoj vklad {tutovky(mine.stake)} sa ti vráti.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 text-sm">
            <li className="grid grid-cols-[1fr_3rem_3rem_3rem_3.5rem] pb-1 text-xs text-neutral-500" aria-hidden>
              <span>Hráč</span><span className="text-center">Tip</span><span className="text-right">Vklad</span><span className="text-right">Kurz</span><span className="text-right">Výhra</span>
            </li>
            {[...(mine ? [mine] : []), ...others].map((b) => (
              <li key={b.user_id} className="grid grid-cols-[1fr_3rem_3rem_3rem_3.5rem] items-center py-1.5">
                <Link to={`/hrac/${b.user_id}`} className={`truncate underline decoration-neutral-300 underline-offset-4 ${b.user_id === userId ? 'font-semibold' : ''}`}>{profiles.get(b.user_id)?.nickname ?? '?'}</Link>
                <span className="scoreboard text-center">{b.home_goals}:{b.away_goals}</span>
                <span className="text-right tabular-nums">{b.stake}</span>
                <span className="text-right tabular-nums">{oddsFmt.format(b.odds)}</span>
                <span className="text-right font-semibold tabular-nums">{b.payout ?? '–'}</span>
              </li>
            ))}
            {!mine && <li className="py-1.5 text-neutral-500">Na tento zápas si nestavil.</li>}
          </ul>
        )}
      </div>
    </MatchCard>
  )
}
