import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import type { Fixture, Profile } from '@/lib/data'
import { ODDS_HIDDEN } from '@/lib/features'
import { errorText } from '@/lib/supabase'
import { scoreText, tipState } from '@/lib/tipState'

export interface MatchTip {
  user_id: string
  fixture_id: number
  kind: '1x2' | 'exact'
  outcome: 'H' | 'D' | 'A' | null
  home_goals: number | null
  away_goals: number | null
  points: number | null
  is_final: boolean
}

export type TipInput = Pick<MatchTip, 'kind' | 'outcome' | 'home_goals' | 'away_goals'>
/** Saving is the page's business: each competition has its own tips table. */
export type SaveTip = (fixtureId: number, tip: TipInput) => PromiseLike<{ error: unknown }>
/** A team as the card shows it; `badge` is an image URL, null when the team has none. */
export interface CardTeam { name: string; short_name: string; badge: string | null }

const OUTCOME_LABEL = { H: '1', D: 'X', A: '2' } as const

export function tipLabel(t: MatchTip) {
  return t.kind === '1x2' ? OUTCOME_LABEL[t.outcome!] : `${t.home_goals}:${t.away_goals}`
}

export const oddsFmt = new Intl.NumberFormat('sk-SK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * The odds under the teams they belong to: home, draw, away. The one that matches the typed score lights up.
 * Information only, so it must not look like buttons.
 */
export function Odds({ fixture, home, away, picked }: { fixture: Fixture; home: CardTeam; away: CardTeam; picked: 'H' | 'D' | 'A' | null }) {
  const { odds_home, odds_draw, odds_away } = fixture
  if (odds_home == null || odds_draw == null || odds_away == null) return null
  const cells = [
    { id: 'H' as const, odds: odds_home, label: `Kurz na výhru ${home.name}` },
    { id: 'D' as const, odds: odds_draw, label: 'Kurz na remízu' },
    { id: 'A' as const, odds: odds_away, label: `Kurz na výhru ${away.name}` },
  ]
  return (
    <ul className="mx-4 mt-3 grid grid-cols-3 rounded-lg bg-neutral-100">
      {cells.map((c) => (
        <li key={c.id} className={`flex items-baseline justify-center gap-2 rounded-lg py-1.5 transition-colors duration-200 motion-reduce:transition-none ${c.id === picked ? 'bg-club text-club-ink' : ''}`}>
          <span className="sr-only">{c.label}: </span>
          <span className={`text-sm ${c.id === picked ? '' : 'text-neutral-600'}`} aria-hidden>{OUTCOME_LABEL[c.id]}</span>
          <span className="font-semibold tabular-nums">{oddsFmt.format(c.odds)}</span>
        </li>
      ))}
    </ul>
  )
}

const kickoffFmt = new Intl.DateTimeFormat('sk-SK', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

/** The frame every match card shares: teams, score and kickoff. `note` follows the kickoff time. */
export function MatchCard({ fixture, home, away, note, highlight, children }: {
  fixture: Fixture
  home: CardTeam
  away: CardTeam
  note?: string
  highlight?: boolean
  children: React.ReactNode
}) {
  return (
    <article id={`zapas-${fixture.id}`} className={`rounded-xl bg-white text-neutral-900 shadow-md ${highlight ? 'ring-4 ring-[var(--club-secondary)]' : ''}`}>
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pt-4">
        <div className="flex items-center gap-2">
          {home.badge && <img src={home.badge} alt="" className="size-8" />}
          <span className="min-w-0 font-semibold wrap-break-word">{home.name}</span>
        </div>
        <span className="scoreboard text-2xl">{scoreText(fixture)}</span>
        <div className="flex items-center justify-end gap-2 text-right">
          <span className="min-w-0 font-semibold wrap-break-word">{away.name}</span>
          {away.badge && <img src={away.badge} alt="" className="size-8" />}
        </div>
      </header>
      <p className="px-4 pt-1 text-center text-xs text-neutral-500">
        {tipState(fixture) === 'postponed' ? 'Zápas je odložený, termín zatiaľ nie je známy.'
          : `${kickoffFmt.format(new Date(fixture.kickoff_time!))}${note ?? ''}`}
      </p>
      {children}
    </article>
  )
}

/** The two goal fields of an open card. */
export function ScoreInputs({ home, away, h, a, setH, setA }: {
  home: CardTeam; away: CardTeam; h: string; a: string; setH: (v: string) => void; setA: (v: string) => void
}) {
  return (
    <>
      <input aria-label={`Góly ${home.name}`} inputMode="numeric" type="number" min={0} max={20} required value={h}
        onChange={(e) => setH(e.target.value)} className="scoreboard h-14 w-16 rounded-lg border-2 border-neutral-300 text-center text-3xl" />
      <span className="scoreboard text-2xl">:</span>
      <input aria-label={`Góly ${away.name}`} inputMode="numeric" type="number" min={0} max={20} required value={a}
        onChange={(e) => setA(e.target.value)} className="scoreboard h-14 w-16 rounded-lg border-2 border-neutral-300 text-center text-3xl" />
    </>
  )
}

/** A typed number of goals, null when it is not a valid one. */
export const goals = (v: string) => (/^\d{1,2}$/.test(v) && Number(v) <= 20 ? Number(v) : null)

export function MatchTipCard({ fixture, home, away, myTip, others, profiles, userId, save: saveTip, onSaved, highlight }: {
  fixture: Fixture
  highlight?: boolean
  home: CardTeam
  away: CardTeam
  myTip: MatchTip | undefined
  others: MatchTip[]
  profiles: Map<string, Profile>
  userId: string
  save: SaveTip
  onSaved: () => void
}) {
  const state = tipState(fixture)
  const [h, setH] = useState(myTip?.home_goals?.toString() ?? '')
  const [a, setA] = useState(myTip?.away_goals?.toString() ?? '')
  const [error, setError] = useState<string | null>(null)

  // The saved tip can arrive after the first render (loading, refetch): show it in the fields.
  const [savedH, savedA] = [myTip?.home_goals, myTip?.away_goals]
  useEffect(() => {
    if (savedH == null || savedA == null) return
    setH(String(savedH))
    setA(String(savedA))
  }, [savedH, savedA])

  async function save(tip: Partial<TipInput> & Pick<TipInput, 'kind'>) {
    setError(null)
    const { error } = await saveTip(fixture.id, { outcome: null, home_goals: null, away_goals: null, ...tip })
    if (error) return setError(errorText(error))
    toast.success(`Tip uložený: ${home.short_name} – ${away.short_name}`, { id: `tip-${fixture.id}` })
    onSaved()
  }

  // A full score saves itself.
  const [hg, ag] = [goals(h), goals(a)]
  const changed = hg != null && ag != null && !(myTip?.kind === 'exact' && myTip.home_goals === hg && myTip.away_goals === ag)
  useEffect(() => {
    if (!changed || state !== 'open') return
    const t = setTimeout(() => save({ kind: 'exact', home_goals: hg!, away_goals: ag! }), 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hg, ag, changed, state])

  return (
    <MatchCard fixture={fixture} home={home} away={away} highlight={highlight}
      note={state === 'scored' ? (fixture.finished ? ' · koniec' : ' · IQ sú predbežné') : ''}>
      {!ODDS_HIDDEN && state === 'open' && <Odds fixture={fixture} home={home} away={away}
        picked={hg == null || ag == null ? null : hg > ag ? 'H' : hg < ag ? 'A' : 'D'} />}

      <div className="p-4">
        {state === 'open' ? (
          <>
            <p className="mb-3 text-center text-sm text-neutral-600">Víťaz alebo remíza <b>3 IQ</b>, presné skóre <b>+3 IQ</b></p>
            <form className="flex items-center justify-center gap-3"
              onSubmit={(e) => { e.preventDefault(); if (changed) save({ kind: 'exact', home_goals: hg!, away_goals: ag! }) }}>
              <ScoreInputs home={home} away={away} h={h} a={a} setH={setH} setA={setA} />
            </form>
            <p className="mt-2 h-5 text-center text-sm" aria-live="polite">
              {error ? <span className="text-red-700">{error}</span>
                : myTip ? <span className="text-neutral-600">Tvoj tip: <b>{tipLabel(myTip)}</b> · uloží sa sám, meniť ho môžeš do výkopu</span>
                : <span className="text-neutral-500">Zadaj oba počty gólov, tip sa uloží sám.</span>}
            </p>
          </>
        ) : state === 'postponed' ? (
          myTip && <p className="text-center text-sm">Tvoj tip {tipLabel(myTip)} ostáva platný do nového termínu.</p>
        ) : (
          <>
            <ul className="divide-y divide-neutral-100 text-sm">
              <li className="grid grid-cols-[1fr_4rem_3.5rem] pb-1 text-xs text-neutral-500" aria-hidden>
                <span>Hráč</span><span className="text-center">Tip</span><span className="text-right">IQ</span>
              </li>
              {[...(myTip ? [myTip] : []), ...others].map((t) => (
                <li key={t.user_id} className="grid grid-cols-[1fr_4rem_3.5rem] items-center py-1.5">
                  <Link to={`/hrac/${t.user_id}`} className={`truncate underline decoration-neutral-300 underline-offset-4 ${t.user_id === userId ? 'font-semibold' : ''}`}>{profiles.get(t.user_id)?.nickname ?? '?'}</Link>
                  <span className="scoreboard text-center">{tipLabel(t)}</span>
                  <span className="text-right font-semibold">{t.points != null ? `${t.points > 0 ? '+' : ''}${t.points}` : '–'}</span>
                </li>
              ))}
              {!myTip && <li className="py-1.5 text-neutral-500">Tento zápas si netipoval.</li>}
            </ul>
            <p className="mt-2 border-t border-neutral-100 pt-2 text-xs leading-relaxed text-neutral-500">
              IQ = body za tip: 3 za správneho víťaza alebo remízu, ďalšie 3 za presný výsledok
              {state === 'locked' ? '. Body pribudnú po skončení zápasu.' : '.'}
            </p>
          </>
        )}
      </div>
    </MatchCard>
  )
}
