import { useState } from 'react'
import { useClTeams } from '@/lib/cl'
import { clRoundName } from '@/lib/clRounds'
import { useTeams } from '@/lib/data'
import { COMP_NAME, type Comp, funFacts, hitRates, percent, type ScoredTip } from '@/lib/playerStats'
import { tipStats } from '@/lib/standings'

const METERS = [
  { key: 'all', label: 'Všetky tipy', about: 'trafený víťaz alebo remíza' },
  { key: 'exact', label: 'Presný výsledok', about: 'trafené skóre' },
  { key: 'winner', label: 'Tipy na víťaza', about: 'tipnutý klub naozaj vyhral' },
  { key: 'draw', label: 'Tipy na remízu', about: 'naozaj sa skončili remízou' },
] as const

/** How well a player tips, next to how the whole group does. */
export function PlayerStats({ tips: all, userId }: { tips: ScoredTip[]; userId: string }) {
  const [comp, setComp] = useState<Comp | ''>('')
  const teams = useTeams()
  const clTeams = useClTeams()
  const scope = comp ? all.filter((t) => t.comp === comp) : all
  const tips = scope.filter((t) => t.user_id === userId)
  const mine = hitRates(tips), group = hitRates(scope)
  const facts = funFacts(tips)
  const miss = tipStats(tips, null).get(userId)?.avgError
  const teamName = (c: Comp, id: number) => (c === 'pl' ? teams.data?.byId.get(id)?.name : clTeams.data?.get(id)?.short_name) ?? '?'

  const rows: [string, string, string?][] = [
    ['Najdlhšia séria', String(facts.streak), 'trafených tipov po sebe'],
    ['Najlepšie kolo', facts.bestRound ? `${facts.bestRound.points} IQ` : '–',
      facts.bestRound ? `${facts.bestRound.comp === 'cl' ? `LM, ${clRoundName(facts.bestRound.gw)}` : `PL, ${facts.bestRound.gw}. kolo`}` : undefined],
    ['Najčastejší tip', facts.score?.text ?? '–', facts.score ? `${facts.score.n}-krát` : undefined],
    ['Priemerná chyba', miss == null ? '–' : miss.toFixed(1).replace('.', ','), 'gólu na tip'],
  ]

  return (
    <div className="rounded-xl bg-white p-4 text-neutral-900 shadow-md">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Úspešnosť tipov</h2>
        <select aria-label="Súťaž" value={comp} onChange={(e) => setComp(e.target.value as Comp | '')}
          className="rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm">
          <option value="">Obe súťaže</option>
          {(['pl', 'cl'] as const).map((c) => <option key={c} value={c}>{COMP_NAME[c]}</option>)}
        </select>
      </div>
      {tips.length === 0 ? <p className="mt-2 text-sm text-neutral-600">Zatiaľ žiadny vyhodnotený tip.</p> : (
        <>
          <ul className="mt-3 space-y-4">
            {METERS.map((m) => {
              const p = percent(mine[m.key]), g = percent(group[m.key])
              return (
                <li key={m.key}>
                  <div className="flex items-end justify-between gap-3">
                    <span>
                      <span className="block font-semibold">{m.label}</span>
                      <span className="block text-xs text-neutral-600">{m.about}: {mine[m.key].hits} z {mine[m.key].of}</span>
                    </span>
                    <span className="scoreboard text-3xl leading-none">{p == null ? '–' : `${p} %`}</span>
                  </div>
                  <div className="relative mt-1.5 h-3 rounded-full bg-neutral-200">
                    <div className="h-full rounded-full bg-[var(--club-primary)]" style={{ width: `${p ?? 0}%` }} />
                    {g != null && <span aria-hidden className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full bg-neutral-950 ring-2 ring-white" style={{ left: `${g}%` }} />}
                  </div>
                  {g != null && <span className="sr-only">Všetci hráči spolu: {g} %</span>}
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-neutral-600">Čierna čiarka je úspešnosť všetkých hráčov spolu.</p>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-neutral-200 pt-4">
            {rows.map(([label, value, note]) => (
              <div key={label}>
                <dt className="text-sm text-neutral-600">{label}</dt>
                <dd><span className="scoreboard text-2xl">{value}</span>{note && <span className="block text-xs text-neutral-600">{note}</span>}</dd>
              </div>
            ))}
            {facts.club && (
              <div className="col-span-2">
                <dt className="text-sm text-neutral-600">Klub, ktorý najlepšie odhadne</dt>
                <dd><span className="scoreboard text-2xl">{teamName(facts.club.comp, facts.club.team)}</span>
                  <span className="block text-xs text-neutral-600">{facts.club.hits} z {facts.club.of} zápasov trafených</span></dd>
              </div>
            )}
          </dl>
        </>
      )}
    </div>
  )
}
