import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Avatar } from '@/components/Avatar'
import { BetCard } from '@/components/BetCard'
import { type CardTeam, oddsFmt } from '@/components/MatchTipCard'
import { PillTabs } from '@/components/PillTabs'
import { RoundHeader } from '@/components/RoundHeader'
import { CardsSkeleton } from '@/components/Skeleton'
import { useBetaBoard, useBetaFixtures, useBets, useIsBeta } from '@/lib/beta'
import { type Bet, ROUND_LIMIT, ticket, tutovky, winnings } from '@/lib/betting'
import { badgeUrl } from '@/lib/clubColors'
import { type Fixture, type Profile, useProfiles, useSession, useTeams } from '@/lib/data'
import { defaultRound } from '@/lib/roundView'
import { tipState } from '@/lib/tipState'
import { useRoundGws } from './Round'

const TABS = [{ id: 'zapasy', label: 'Zápasy' }, { id: 'tiket', label: 'Môj tiket' }, { id: 'tabulka', label: 'Tabuľka' }] as const

/** Betting with tutovky, for whitelisted players only. */
export function Beta() {
  const beta = useIsBeta()
  if (beta.data) return <Betting />
  return beta.isPending ? <CardsSkeleton /> : <Navigate to="/" replace />
}

function Betting() {
  const qc = useQueryClient()
  const session = useSession()
  const teams = useTeams()
  const profiles = useProfiles()
  const fixtures = useBetaFixtures()
  const bets = useBets()
  const board = useBetaBoard()
  const gws = useRoundGws()
  const [params, setParams] = useSearchParams()
  // Re-render every minute, so a card locks at its kickoff.
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000)
    return () => clearInterval(t)
  }, [])

  if ([teams, profiles, fixtures, bets, board].some((q) => q.isError && !q.data)) {
    return <p className="rounded-xl bg-black/25 p-3">Dáta sa nepodarilo načítať. Skús to znova o chvíľu.</p>
  }
  if (!session || !teams.data || !profiles.data || !fixtures.data || !bets.data || !board.data) return <CardsSkeleton />
  const userId = session.user.id
  const options = gws.filter((g) => fixtures.data.some((f) => f.gameweek_id === g))
  const gw = options.find((o) => o === Number(params.get('kolo'))) ?? defaultRound(fixtures.data, options)
  const tab = TABS.find((t) => t.id === params.get('cast'))?.id ?? 'zapasy'
  const set = (key: string, value: string) => setParams((p) => { p.set(key, value); return p }, { replace: true })

  const round = fixtures.data.filter((f) => f.gameweek_id === gw)
  const inRound = new Set(round.map((f) => f.id))
  const mine = bets.data.filter((b) => b.user_id === userId)
  const myRound = mine.filter((b) => inRound.has(b.fixture_id))
  const inPlay = mine.filter((b) => b.payout == null).reduce((s, b) => s + b.stake, 0)
  const cash = (board.data.find((r) => r.user_id === userId)?.balance ?? 0) - inPlay
  const sum = ticket(myRound)
  const left = Math.min(ROUND_LIMIT - sum.stake, cash)
  const byUser = new Map(profiles.data.map((p) => [p.id, p]))
  const teamOf = (id: number): CardTeam => {
    const t = teams.data.byId.get(id)
    return { name: t?.name ?? '?', short_name: t?.short_name ?? '?', badge: t ? badgeUrl(t.code) : null }
  }

  return (
    <section>
      <RoundHeader eyebrow="Beta · stávky" gw={gw} options={options} nameOf={(o) => `${o}. kolo`} onPick={(o) => set('kolo', String(o))}>
        <p>Máš <b>{tutovky(cash)}</b>{inPlay > 0 && <>, v hre ďalších <b>{inPlay}</b></>}</p>
      </RoundHeader>
      <PillTabs tabs={TABS} value={tab} onPick={(t) => set('cast', t)} />

      {/* Hidden, not removed: a bet saves itself a moment after typing, and a quick tap on a tab must not lose it. */}
      <div hidden={tab !== 'zapasy'} className="space-y-3">
        {round.length === 0 && <p className="rounded-xl bg-black/25 p-3">Šestica zápasov na ďalšie kolo ešte nie je vybraná.</p>}
        {round.length > 0 && (
          <div className="rounded-xl bg-black/25 p-3" aria-live="polite">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">{left > 0 ? `Na toto kolo ti ostáva ${tutovky(left)}` : 'Na toto kolo máš vsadené všetko'}</p>
              <span className="scoreboard text-xl">{sum.stake}/{ROUND_LIMIT}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-[var(--club-secondary)] transition-[width] duration-500" style={{ width: `${(sum.stake / ROUND_LIMIT) * 100}%` }} />
            </div>
          </div>
        )}
        {round.map((f) => {
          const my = myRound.find((b) => b.fixture_id === f.id)
          return (
            <BetCard key={f.id} fixture={f} home={teamOf(f.team_h)} away={teamOf(f.team_a)} mine={my}
              others={bets.data.filter((b) => b.fixture_id === f.id && b.user_id !== userId)}
              profiles={byUser} userId={userId} free={left + (my?.stake ?? 0)}
              onSaved={() => qc.invalidateQueries({ queryKey: ['beta', 'bets'] })} />
          )
        })}
        <Rules />
      </div>
      {tab === 'tiket' && <Ticket round={round} bets={myRound} teamOf={teamOf} />}
      {tab === 'tabulka' && <Board rows={board.data} profiles={byUser} me={userId} />}
    </section>
  )
}

/** The bet, what the right winner or draw returns, and what the exact score returns. */
const TICKET_COLS = 'grid grid-cols-[minmax(0,1fr)_3.5rem_4rem] gap-x-3 px-4'

function Ticket({ round, bets, teamOf }: { round: Fixture[]; bets: Bet[]; teamOf: (id: number) => CardTeam }) {
  if (bets.length === 0) return <p className="rounded-xl bg-black/25 p-3">Tiket je prázdny. Zadaj výsledok a vklad pri niektorom zápase.</p>
  const sum = ticket(bets)
  return (
    <div className="swap-in overflow-hidden rounded-xl bg-white text-neutral-900 shadow-md">
      {sum.open > 0 && (
        <div className={`${TICKET_COLS} items-end border-b border-neutral-200 bg-neutral-50 py-2 text-xs font-semibold text-neutral-500`} aria-hidden>
          <span>Tvoj tip</span><span className="text-right">Výhra</span><span className="text-right">Presné skóre</span>
        </div>
      )}
      <ul className="divide-y divide-neutral-100">
        {round.flatMap((f) => {
          const b = bets.find((x) => x.fixture_id === f.id)
          if (!b) return []
          const w = winnings(b.stake, b.odds)
          const off = tipState(f) === 'postponed'
          return [(
            <li key={f.id} className={`${TICKET_COLS} items-center py-3`}>
              <div className="min-w-0">
                <p className="leading-tight font-semibold">{teamOf(f.team_h).name} – {teamOf(f.team_a).name}</p>
                <p className="mt-1 text-sm text-neutral-600"><span className="scoreboard text-base text-neutral-900">{b.home_goals}:{b.away_goals}</span> · vklad {b.stake} × kurz {oddsFmt.format(b.odds)}</p>
              </div>
              {b.payout == null ? <>
                <span className="scoreboard text-right text-xl"><span className="sr-only">Výhra </span>{w.outcome}</span>
                <span className="scoreboard text-right text-xl"><span className="sr-only">Pri presnom skóre </span>{w.exact}</span>
              </> : (
                <span className="col-span-2 text-right text-sm">
                  {off ? <span className="text-neutral-600">Odložený, vrátené {b.payout}</span>
                    : b.payout > 0 ? <b className="text-green-700">Výhra {b.payout}</b>
                    : <span className="text-red-700">Nevyšlo</span>}
                </span>
              )}
            </li>
          )]
        })}
      </ul>
      <div className={`${TICKET_COLS} items-center border-t-2 border-dashed border-neutral-300 bg-neutral-50 py-3`}>
        <div>
          <p className="font-semibold">{sum.open > 0 ? 'Spolu môžeš získať' : 'Spolu sa ti vrátilo'}</p>
          <p className="text-sm text-neutral-600">Vsadené: {tutovky(sum.stake)}</p>
        </div>
        {sum.open > 0 ? <>
          <span className="scoreboard text-right text-2xl"><span className="sr-only">Výhra </span>{sum.outcome}</span>
          <span className="scoreboard text-right text-2xl"><span className="sr-only">Pri presnom skóre </span>{sum.exact}</span>
        </> : <span className="scoreboard col-span-2 text-right text-2xl">{sum.exact}</span>}
      </div>
    </div>
  )
}

function Board({ rows, profiles, me }: { rows: { user_id: string; balance: number }[]; profiles: Map<string, Profile>; me: string }) {
  return (
    <>
      <ol className="swap-in overflow-hidden rounded-xl bg-white text-neutral-900 shadow-md">
        {rows.map((r) => (
          <li key={r.user_id} className={`grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 border-b border-neutral-100 px-3 py-2.5 text-sm last:border-0 ${r.user_id === me ? 'bg-neutral-100 font-semibold' : ''}`}>
            {/* Equal balances share a place. */}
            <span className="scoreboard text-base text-neutral-500">{rows.findIndex((x) => x.balance === r.balance) + 1}</span>
            <span className="flex min-w-0 items-center gap-1.5">
              <Avatar userId={r.user_id} />
              <Link to={`/hrac/${r.user_id}`} className="-my-2 truncate py-2 underline decoration-neutral-300 underline-offset-4">{profiles.get(r.user_id)?.nickname ?? '?'}</Link>
            </span>
            <span className="scoreboard text-xl">{tutovky(r.balance)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs">Stav po vyhodnotených zápasoch. Vklady, ktoré sú ešte v hre, sa odpočítajú až po zápase.</p>
    </>
  )
}

function Rules() {
  return (
    <details className="rounded-xl bg-black/25 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Ako to funguje</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Každý začína s 1000 tutovkami. Na kolo môžeš vsadiť najviac {ROUND_LIMIT}, rozdelíš si ich ako chceš.</li>
        <li>Trefený víťaz alebo remíza: vklad × kurz. Presný výsledok výhru zdvojnásobí.</li>
        <li>Kurz sa zamkne pri uložení stávky. Keď ju zmeníš, platí nový kurz.</li>
        <li>Stávku môžeš meniť do výkopu. Tikety ostatných uvidíš až po ňom.</li>
        <li>Za odložený zápas sa ti vklad vráti.</li>
        <li>Tutovky nemajú vplyv na IQ ani na level.</li>
      </ul>
    </details>
  )
}
