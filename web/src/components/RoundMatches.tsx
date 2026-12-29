import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { type CardTeam, type MatchTip, MatchTipCard, type SaveTip } from '@/components/MatchTipCard'
import { PillTabs } from '@/components/PillTabs'
import type { Fixture, Profile } from '@/lib/data'
import { firstTab, groupRound, type RoundTab } from '@/lib/roundView'
import { timeLeft } from '@/lib/time'

/**
 * One round: a tab per kind of matches (to tip, being played, played, postponed), then a card per match.
 * Shared by both competitions. Render it once the tips are loaded and with the round as `key`: the first tab depends on both.
 */
export function RoundMatches({ round, postponed = [], tips, teamOf, profiles, userId, save, onSaved, target }: {
  round: Fixture[]
  postponed?: Fixture[]
  tips: MatchTip[]
  teamOf: (id: number) => CardTeam
  profiles: Map<string, Profile>
  userId: string
  save: SaveTip
  onSaved: () => void
  /** Open the tab with this match, scroll to it and highlight it. */
  target?: number | null
}) {
  useEffect(() => {
    if (target) document.getElementById(`zapas-${target}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [target])

  // Re-render every minute so the countdown stays true.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(t)
  }, [])

  const { open, live, done, undated } = groupRound(round, now)
  const groups = [
    { id: 'open' as const, title: 'Na tipovanie', list: open },
    { id: 'live' as const, title: 'Hrá sa', list: live },
    { id: 'done' as const, title: 'Odohrané', list: done },
    { id: 'postponed' as const, title: 'Odložené', list: [...postponed, ...undated] },
  ]
  const shown = groups.filter((g) => g.list.length > 0)
  const mine = (f: Fixture) => tips.find((t) => t.fixture_id === f.id && t.user_id === userId)
  const tipped = open.filter(mine).length
  // Decided once, so saving the last tip does not switch the tab under the player's hands.
  const [first] = useState(() => groups.find((g) => g.list.some((f) => f.id === target))?.id
    ?? firstTab({ open: open.length, live: live.length, done: done.length, postponed: groups[3].list.length }, open.length - tipped))
  // The choice is in the URL, so Back from a player's profile returns to the same tab. A tab can empty itself at a kickoff.
  const [params, setParams] = useSearchParams()
  const tab = shown.find((g) => g.id === params.get('zapasy')) ?? shown.find((g) => g.id === first) ?? shown[0]
  // Which way the matches slide in: from the side of the tapped tab. Nothing slides until the first tap.
  const [slide, setSlide] = useState('')
  function pick(id: RoundTab) {
    if (id === tab.id) return
    const at = (t: RoundTab) => shown.findIndex((g) => g.id === t)
    setSlide(at(id) > at(tab.id) ? 'slide-next' : 'slide-prev')
    setParams((p) => { p.set('zapasy', id); return p }, { replace: true })
  }
  const nextKickoff = open.find((f) => !mine(f)) ?? open[0]
  const card = (f: Fixture) => (
    <MatchTipCard
      key={f.id}
      fixture={f}
      highlight={f.id === target}
      home={teamOf(f.team_h)}
      away={teamOf(f.team_a)}
      myTip={mine(f)}
      others={tips.filter((t) => t.fixture_id === f.id && t.user_id !== userId)}
      profiles={profiles}
      userId={userId}
      save={save}
      onSaved={onSaved}
    />
  )

  const progress = open.length > 0 && (
    <div className="rounded-xl bg-black/25 p-3" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">Natipované {tipped} z {open.length} {open.length === 1 ? 'zápasu' : 'zápasov'}</p>
        <span className="scoreboard text-xl">{tipped}/{open.length}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
        <div className="h-full rounded-full bg-[var(--club-secondary)] transition-[width] duration-500" style={{ width: `${(tipped / open.length) * 100}%` }} />
      </div>
      {nextKickoff?.kickoff_time && (
        <p className="mt-2 text-sm">
          {tipped < open.length ? 'Najbližší nenatipovaný zápas' : 'Najbližší zápas'} začína o {timeLeft(Date.parse(nextKickoff.kickoff_time) - now)}. Tip sa zamkne pri výkope.
        </p>
      )}
    </div>
  )

  return (
    <>
      {shown.length > 1 && (
        <PillTabs value={tab.id} onPick={pick}
          tabs={shown.map((g) => ({
            id: g.id,
            // The name leads, the count follows it. Four tabs, or three on a very narrow phone, have no room side by side.
            label: (
              <span className={`flex items-center gap-x-1.5 gap-y-1 leading-tight whitespace-nowrap ${shown.length > 3 ? 'flex-col' : 'flex-col min-[360px]:flex-row'}`}>
                {g.title}
                <span className={`min-w-5 rounded px-1 text-center text-xs leading-5 tabular-nums transition-colors duration-300 ${g === tab ? 'bg-club text-club-ink' : 'bg-black/25'}`}>{g.list.length}</span>
              </span>
            ),
          }))} />
      )}
      {/* Without tabs nothing else says that these matches are postponed. */}
      {shown.length === 1 && tab.id === 'postponed' && <h2 className="font-heading mb-3 text-2xl">Odložené zápasy</h2>}
      {/* The other tabs are hidden, not removed: a tip saves itself a moment after typing, and a quick tap on a tab must not lose it. */}
      {/* Full width and clipped, so the slide never makes the page scroll sideways. */}
      <div className="-mx-3 overflow-x-clip px-3">
        {shown.map((g) => (
          <div key={g.id} hidden={g !== tab} className={`space-y-3 ${slide || 'swap-in'}`}>
            {g.id === 'open' && progress}
            {g.list.map(card)}
          </div>
        ))}
      </div>
    </>
  )
}
