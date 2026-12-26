import { BookOpen, LogOut } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PlayerProfile } from '@/components/PlayerProfile'
import { PushToggle } from '@/components/PushToggle'
import { type Profile as ProfileRow, useIqRows } from '@/lib/data'
import { levelFor, MAX_LEVEL, TITLES } from '@shared/level.ts'
import { iqSummary } from '@/lib/standings'
import { supabase } from '@/lib/supabase'

export function Profile({ profile }: { profile: ProfileRow }) {
  const iq = useIqRows()
  const title = iq.data && levelFor(iqSummary(iq.data.individual, iq.data.club, profile.id).peak).title

  return (
    <section className="space-y-4">
      <PlayerProfile profile={profile} mine />

      <PushToggle />

      <div className="rounded-xl bg-white p-4 text-neutral-900 shadow-md">
        <h2 className="mb-2 font-semibold">Tituly</h2>
        <ol className="space-y-1 text-sm">
          {TITLES.map((t, i) => {
            const to = TITLES[i + 1] ? TITLES[i + 1].from - 1 : MAX_LEVEL
            const mine = title === t.title
            return (
              <li key={t.title} className={`flex justify-between rounded-md px-2 py-1 ${mine ? 'bg-neutral-100 font-semibold' : ''}`}>
                <span>{t.title} <span className="text-neutral-500">· {t.about}</span></span>
                <span className="text-neutral-500">{t.from === to ? `level ${to}` : `level ${t.from}–${to}`}</span>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="flex items-center justify-between gap-3">
        <Link to="/pravidla" className="inline-flex items-center gap-2 font-semibold underline underline-offset-4">
          <BookOpen className="size-4" aria-hidden /> Ako sa hrá
        </Link>
        <button className="inline-flex items-center gap-2 text-sm underline underline-offset-4" onClick={() => supabase.auth.signOut()}>
          <LogOut className="size-4" aria-hidden /> Odhlásiť sa
        </button>
      </div>
    </section>
  )
}
