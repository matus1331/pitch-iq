import { CalendarCheck, Crosshair, Crown, Equal, Flame, type LucideIcon, PartyPopper, Star, Swords, Target } from 'lucide-react'
import { METAL } from '@/components/TrophyCabinet'
import type { Badge, BadgeId } from '@/lib/playerStats'

const ICON: Record<BadgeId, LucideIcon> = {
  exact: Target, streak: Flame, winner: Crown, draws: Equal, round: Crosshair,
  goals: PartyPopper, regular: CalendarCheck, europe: Star, duels: Swords,
}
const TIERS = [
  { name: 'Bronz', next: 'bronz', metal: METAL.bronze },
  { name: 'Striebro', next: 'striebro', metal: METAL.silver },
  { name: 'Zlato', next: 'zlato', metal: METAL.gold },
]

/** Badges as match pennants on a string. Another player's profile shows only the earned ones. */
export function Badges({ badges, mine }: { badges: Badge[]; mine: boolean }) {
  const earned = badges.filter((b) => b.tier > 0)
  const shown = mine ? badges : earned
  return (
    <div className="rounded-xl bg-white p-4 text-neutral-900 shadow-md">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">Odznaky tejto sezóny</h2>
        <p className="text-sm text-neutral-600">{earned.length} z {badges.length}</p>
      </div>
      {mine && <p className="text-sm text-neutral-600">Každý má tri stupne: bronz, striebro a zlato.</p>}
      {shown.length === 0 && <p className="mt-2 text-sm text-neutral-600">Zatiaľ žiadny odznak.</p>}
      <ul className="mt-4 grid grid-cols-3 gap-y-5">
        {shown.map((b) => {
          const tier = TIERS[b.tier - 1]
          const next = TIERS[b.tier]
          const Icon = ICON[b.id]
          return (
            <li key={b.id} className="flex flex-col items-center border-t-4 border-neutral-300 px-1 text-center">
              <span aria-hidden className={`flex h-20 w-14 justify-center pt-4 [clip-path:polygon(0_0,100%_0,100%_65%,50%_100%,0_65%)] ${tier ? 'text-neutral-950' : 'bg-neutral-200 text-neutral-500'}`}
                style={tier && { background: `linear-gradient(90deg, ${tier.metal[0]} 50%, color-mix(in srgb, ${tier.metal[0]} 80%, ${tier.metal[1]}) 50%)` }}>
                <Icon className="size-7" />
              </span>
              <span className="mt-1 leading-tight font-semibold">{b.name}</span>
              <span className="text-xs text-neutral-600">{b.about}</span>
              <span className="mt-1 text-xs font-semibold">{tier ? `${tier.name}${mine && next ? '' : `, ${b.value}`}` : 'Nezískaný'}</span>
              {mine && next && <span className="text-xs text-neutral-600">{b.value} z {b.tiers[b.tier]} na {next.next}</span>}
            </li>
          )
        })}
        {/* The string runs on to the end of the row. */}
        {Array.from({ length: (3 - (shown.length % 3)) % 3 }, (_, i) => <li key={i} aria-hidden className="border-t-4 border-neutral-300" />)}
      </ul>
    </div>
  )
}
