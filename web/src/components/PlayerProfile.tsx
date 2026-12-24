import type { CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Avatar } from '@/components/Avatar'
import { AvatarPicker } from '@/components/AvatarPicker'
import { Badges } from '@/components/Badges'
import { PillTabs } from '@/components/PillTabs'
import { PlayerStats } from '@/components/PlayerStats'
import { CardsSkeleton } from '@/components/Skeleton'
import { TrophyCabinet } from '@/components/TrophyCabinet'
import { useClFixtures, useClTips } from '@/lib/cl'
import { clResults } from '@/lib/clRounds'
import { badgeUrl, CLUB_COLORS, NEUTRAL_COLORS } from '@/lib/clubColors'
import { type Profile, useDuels, useGameweeks, useIqRows, useSeasonResults, useTeams, useTipResults } from '@/lib/data'
import { DUELS_ENABLED } from '@/lib/features'
import { badgesOf, runningPlace, type ScoredTip } from '@/lib/playerStats'
import { duelRecord, iqSummary } from '@/lib/standings'
import { levelFor, MAX_LEVEL } from '@shared/level.ts'

const TABS = [{ id: 'trophies', label: 'Vitrína' }, { id: 'stats', label: 'Štatistiky' }, { id: 'badges', label: 'Odznaky' }] as const

/** A player as everybody sees them, in the colours of their club: level, trophies, statistics, badges. */
export function PlayerProfile({ profile, mine }: { profile: Profile; mine: boolean }) {
  // In the URL, so a link can open one part (components/WhatsNew.tsx).
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === params.get('sekcia'))?.id ?? 'trophies'
  const teams = useTeams()
  const iq = useIqRows()
  const duels = useDuels()
  const plTips = useTipResults()
  const clTips = useClTips()
  const clFixtures = useClFixtures()
  const gws = useGameweeks()
  const results = useSeasonResults()
  if ([teams, iq, duels, plTips, clTips, clFixtures, gws].some((q) => q.isError && !q.data)) {
    return <p className="rounded-xl bg-black/25 p-3">Dáta sa nepodarilo načítať. Skús to znova o chvíľu.</p>
  }
  if (!teams.data || !iq.data || !duels.data || !plTips.data || !clTips.data || !clFixtures.data || !gws.data || results.isLoading) {
    return <CardsSkeleton count={4} />
  }

  const id = profile.id
  const club = teams.data.byId.get(profile.club_team_id ?? -1)
  const colors = (club && CLUB_COLORS[club.short_name]) || NEUTRAL_COLORS
  const crest = club && (
    <span className="absolute -right-1.5 -bottom-1.5 grid size-8 place-items-center rounded-full bg-white shadow">
      <img src={badgeUrl(club.code)} alt="" className="size-6 object-contain" />
    </span>
  )
  const tips: ScoredTip[] = [...plTips.data, ...clResults(clTips.data, clFixtures.data)]
  const s = iqSummary(iq.data.individual, iq.data.club, id)
  const rec = duelRecord(duels.data, id)
  // IQ can drop after negative lineup points; the level never does because it comes from the peak.
  const lv = levelFor(s.peak)
  const pct = lv.needed ? Math.round((lv.progress / lv.needed) * 100) : 100

  return (
    <div className="space-y-4" style={{ '--club-primary': colors.primary, '--club-secondary': colors.secondary, '--club-text': colors.text } as CSSProperties}>
      <div className="overflow-hidden rounded-xl bg-white text-neutral-900 shadow-md">
        <div className="scarf h-3" aria-hidden />
        <div className="flex items-center gap-4 bg-[var(--club-primary)] p-4 text-[var(--club-text)]">
          {mine ? <AvatarPicker profile={profile} colors={colors}>{crest}</AvatarPicker> : (
            <span className="relative flex shrink-0"><Avatar userId={id} className="size-20 ring-2 ring-[var(--club-text)]" />{crest}</span>
          )}
          <div className="min-w-0">
            <h1 className="font-heading truncate text-4xl leading-tight">{profile.nickname}</h1>
            {club && <p className="truncate">{club.name}</p>}
          </div>
        </div>
        <div className="p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-heading text-3xl leading-none">Level {lv.level}</p>
            <p className="text-right font-semibold">{lv.title}</p>
          </div>
          <p className="text-sm text-neutral-600">{lv.about}</p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-neutral-200" role="progressbar"
            aria-valuemin={0} aria-valuemax={lv.needed ?? 1} aria-valuenow={lv.needed ? lv.progress : 1}
            aria-label={`Postup na level ${Math.min(lv.level + 1, MAX_LEVEL)}`}>
            <div className="h-full rounded-full bg-[var(--club-primary)]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm">
            {lv.needed
              ? `${lv.progress} / ${lv.needed} IQ, ešte ${lv.needed - lv.progress} IQ na level ${lv.level + 1}`
              : 'Najvyšší level. Viac sa už nedá.'}
          </p>
        </div>
      </div>

      <PillTabs tabs={TABS} value={tab} onPick={(t) => setParams({ sekcia: t }, { replace: true })} />
      <div key={tab} className="swap-in space-y-4">
        {tab === 'trophies' && (
          <TrophyCabinet mine={mine} failed={results.isError} results={(results.data ?? []).filter((r) => r.user_id === id)}
            running={(['pl', 'cl'] as const).flatMap((c) => runningPlace(tips, c, id) ?? [])} />
        )}
        {tab === 'stats' && <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white p-4 text-neutral-900 shadow-md">
              <p className="text-sm text-neutral-600">IQ spolu</p>
              <p className="scoreboard text-4xl">{s.total}</p>
            </div>
            <div className="rounded-xl bg-white p-4 text-neutral-900 shadow-md">
              <p className="text-sm text-neutral-600">{s.lastRound ? `Posledné kolo (${s.lastRound}.)` : 'Posledné kolo'}</p>
              <p className="scoreboard text-4xl">{s.lastRoundIndividual + s.lastRoundClub}</p>
              {s.lastRound && <p className="text-xs text-neutral-600">zápasy {s.lastRoundIndividual}, klub {s.lastRoundClub}</p>}
            </div>
          </div>
          <PlayerStats tips={tips} userId={id} />
          {DUELS_ENABLED && (
            <div className="rounded-xl bg-white p-4 text-neutral-900 shadow-md">
              <h2 className="mb-2 font-semibold">Duely</h2>
              {rec.won + rec.drawn + rec.lost === 0 ? (
                <p className="text-sm text-neutral-600">Zatiaľ žiadny odohraný duel.{mine && ' Kamoša vyzveš v záložke Duely.'}</p>
              ) : (
                <dl className="grid grid-cols-3 gap-2 text-center">
                  <div><dt className="text-xs text-neutral-600">Bilancia V–R–P</dt><dd className="scoreboard text-2xl">{rec.won}–{rec.drawn}–{rec.lost}</dd></div>
                  <div><dt className="text-xs text-neutral-600">Rešpekt z duelov</dt><dd className="scoreboard text-2xl">{rec.net > 0 ? '+' : ''}{rec.net}</dd></div>
                  <div><dt className="text-xs text-neutral-600">Najdlhšia séria</dt><dd className="scoreboard text-2xl">{rec.bestStreak}</dd></div>
                </dl>
              )}
            </div>
          )}
        </>}
        {tab === 'badges' && (
          <Badges mine={mine} badges={badgesOf(id, tips, new Set(gws.data.filter((g) => g.finished).map((g) => g.id)), DUELS_ENABLED ? rec.won : null)} />
        )}
      </div>
    </div>
  )
}
