import { COMP_NAME, type Comp, placeName, runningPlace, seasonLabel, type SeasonResult } from '@/lib/playerStats'

/** Light and shaded side of each metal; badges use the same three. */
export const METAL = {
  gold: ['#f2c230', '#b98309'],
  silver: ['#d9dfe5', '#8d99a5'],
  bronze: ['#d98d54', '#8f5127'],
} as const
const BY_RANK = [METAL.gold, METAL.silver, METAL.bronze]

/** A cup for the first three places (crowned for the league, big-eared for the Champions League), a plaque below that. */
export function Trophy({ comp, rank }: { comp: Comp; rank: number }) {
  const metal = BY_RANK[rank - 1]
  if (!metal) {
    return (
      <span aria-hidden className="scoreboard flex h-16 w-14 items-center justify-center rounded-t-md border-4 border-b-0 border-[#7a5230] bg-[#f3e6cf] text-2xl text-[#4a2f18]">
        {rank}.
      </span>
    )
  }
  const [light, shade] = metal
  const cup = comp === 'pl' ? 'M16 20h32v10c0 13-7 20-16 20s-16-7-16-20z' : 'M20 8h24l-3 26c-1 10-4 16-9 16s-8-6-9-16z'
  const handles = comp === 'pl' ? 'M16 24H7c0 12 5 18 13 19M48 24h9c0 12-5 18-13 19' : 'M21 10C3 6 4 38 26 42M43 10c18-4 17 28-5 32'
  const clip = `cup-${comp}-${rank}`
  return (
    <svg aria-hidden viewBox="0 0 64 80" className="h-24 w-auto">
      <clipPath id={clip}><rect x="32" width="32" height="80" /></clipPath>
      <path d={handles} fill="none" stroke={shade} strokeWidth="4" strokeLinecap="round" />
      {[light, shade].map((fill, i) => (
        <g key={fill} fill={fill} clipPath={i ? `url(#${clip})` : undefined}>
          <path d={cup} />
          {comp === 'pl' && <path d="M18 17 15 5l9 6 8-9 8 9 9-6-3 12z" />}
          <path d="M29 49h6v9h7v5H22v-5h7z" />
        </g>
      ))}
      <rect x="15" y="63" width="34" height="17" rx="1" fill="#3f2b1e" />
      <text x="32" y="76.5" textAnchor="middle" fontSize="13" fill={light} className="scoreboard">{rank}</text>
    </svg>
  )
}

/** Trophies of finished seasons on a shelf, and below it how the running season looks. */
export function TrophyCabinet({ results, failed, running, mine }: {
  results: SeasonResult[]
  failed: boolean
  running: NonNullable<ReturnType<typeof runningPlace>>[]
  mine: boolean
}) {
  // A finished season has its trophy already.
  const now = running.filter((r) => !results.some((x) => x.season === r.season && x.competition === r.comp))
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-[#1d1410] p-3 text-white shadow-md ring-4 ring-[#7a5230] ring-inset">
        {results.length > 0 ? (
          <ul className="grid grid-cols-3">
            {results.map((r) => (
              <li key={`${r.season}-${r.competition}`} className="flex flex-col pt-4 text-center">
                <span className="flex h-24 items-end justify-center"><Trophy comp={r.competition} rank={r.rank} /></span>
                <span aria-hidden className="h-2 bg-[#7a5230]" />
                <span className="px-1 pt-2 pb-1">
                  <span className="block leading-tight font-semibold">{placeName(r.competition, r.rank)}</span>
                  <span className="mt-0.5 block text-xs text-white/75">{COMP_NAME[r.competition]} {seasonLabel(r.season)}</span>
                  <span className="block text-xs text-white/75">{r.points} IQ, hráčov: {r.players}</span>
                </span>
              </li>
            ))}
            {/* Empty places, so the shelf runs across the whole cabinet. */}
            {Array.from({ length: (3 - (results.length % 3)) % 3 }, (_, i) => (
              <li key={i} aria-hidden className="pt-28"><span className="block h-2 bg-[#7a5230]" /></li>
            ))}
          </ul>
        ) : (
          <div className="text-center">
            <div aria-hidden className="flex h-28 items-end justify-center gap-8 opacity-25 grayscale">
              <Trophy comp="pl" rank={1} /><Trophy comp="cl" rank={1} />
            </div>
            <div aria-hidden className="h-2 bg-[#7a5230]" />
            <p className="px-3 pt-3 pb-2 text-sm">
              {failed ? 'Trofeje sa nepodarilo načítať. Skús to znova o chvíľu.'
                : mine ? 'Tu bude tvoja prvá trofej. Umiestnenie sa sem zapíše po poslednom zápase sezóny.'
                : 'Zatiaľ bez trofeje. Umiestnenie sa sem zapíše po poslednom zápase sezóny.'}
            </p>
          </div>
        )}
      </div>

      {now.length > 0 && (
        <div className="rounded-xl bg-white p-4 text-neutral-900 shadow-md">
          <h2 className="font-semibold">Prebiehajúca sezóna</h2>
          <ul className="divide-y divide-neutral-100">
            {now.map((r) => (
              <li key={r.comp} className="flex items-center gap-3 py-2">
                <span className="scoreboard w-10 text-3xl">{r.rank}.</span>
                <span className="min-w-0 flex-1">
                  <span className="block">{COMP_NAME[r.comp]} {seasonLabel(r.season)}</span>
                  <span className="block text-xs text-neutral-500">
                    {r.players === 1 ? 'zatiaľ jediný tipujúci'
                      : r.gap === 0 ? (r.rank === 1 ? 'rovnako bodov má aj druhý' : 'rovnako bodov ako prvý')
                      : r.rank === 1 ? `náskok ${r.gap} IQ` : `na prvé miesto chýba ${r.gap} IQ`}
                  </span>
                </span>
                <span className="font-semibold">{r.points} IQ</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
