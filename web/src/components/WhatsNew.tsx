import { Crown, type LucideIcon, Swords } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Trophy } from '@/components/TrophyCabinet'
import { Button } from '@/components/ui/button'
import { useSession } from '@/lib/data'
import { DUELS_ENABLED } from '@/lib/features'

/**
 * The news of the latest release. For the next one, replace the texts, `id` and `released` (the day it goes live):
 * everybody who had an account before that day sees the window once per device.
 */
const NEWS: { id: string; released: string; places: { label: string; Icon: LucideIcon; items: { to?: string; title: string; text: string }[] }[] } = {
  id: '2026-12-zalozky',
  released: '2026-12-30',
  // Grouped by where to find it, with the icon and name from the bottom menu. News about something gone has no link.
  places: [
    { label: 'PL a LM', Icon: Crown, items: [
      { to: '/', title: 'Zápasy v záložkách', text: 'Jedným ťuknutím si vyberieš zápasy na tipovanie, tie, čo sa práve hrajú, alebo odohrané.' },
    ] },
    // Only when they are really off, so the window never announces it while the Duely tab is still there.
    ...(DUELS_ENABLED ? [] : [{ label: 'Duely', Icon: Swords, items: [
      { title: 'Duely sme odobrali', text: 'Skoro nikto ich nehral. Tvoje IQ, level aj miesto v tabuľkách ostávajú rovnaké.' },
    ] }]),
  ],
}

const seenKey = (userId: string) => `pitchiq:news-seen:${userId}`
function isDue(userId: string, createdAt: string) {
  // To a new player everything is new; they get the welcome card instead.
  if (Date.parse(createdAt) >= Date.parse(NEWS.released)) return false
  // Without storage the window would come back on every visit, so leave it out.
  try { return localStorage.getItem(seenKey(userId)) !== NEWS.id } catch { return false }
}

export function WhatsNew() {
  const user = useSession()?.user
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const due = !!user && isDue(user.id, user.created_at)
  useEffect(() => {
    if (!due || ref.current?.open) return
    ref.current?.showModal()
    heading.current?.focus()
  }, [due])
  if (!user) return null

  const close = () => ref.current?.close()
  return (
    // onClose also covers Esc and the Android back gesture.
    <dialog ref={ref} aria-labelledby="novinky"
      onClose={() => { try { localStorage.setItem(seenKey(user.id), NEWS.id) } catch { /* shown again next time */ } }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-white text-neutral-900 backdrop:bg-black/70">
      <div className="scarf h-3" aria-hidden />
      <div className="flex items-end justify-between gap-3 bg-[var(--club-primary)] px-5 pt-4 text-[var(--club-text)]">
        <h2 id="novinky" ref={heading} tabIndex={-1} className="font-heading pb-4 text-4xl leading-tight outline-none">Novinky v&nbsp;PitchIQ</h2>
        <Trophy comp="pl" rank={1} />
      </div>
      <div className="px-5 pt-1 pb-5">
        <ul className="divide-y divide-neutral-200">
          {NEWS.places.map(({ label, Icon, items }) => (
            <li key={label} className="flex gap-4 py-3">
              <span className="flex w-12 shrink-0 flex-col items-center gap-0.5 pt-1 text-center text-xs font-semibold">
                <Icon className="size-6" aria-hidden />{label}
              </span>
              <ul className="min-w-0 flex-1">
                {items.map((n) => (
                  <li key={n.title}>
                    {n.to ? (
                      <Link to={n.to} onClick={close} className="block rounded-md py-1.5 focus-visible:outline-2">
                        <span className="block leading-tight font-semibold underline decoration-neutral-300 underline-offset-4">{n.title}</span>
                        <span className="mt-0.5 block text-sm text-neutral-600">{n.text}</span>
                      </Link>
                    ) : (
                      <div className="py-1.5">
                        <p className="leading-tight font-semibold">{n.title}</p>
                        <p className="mt-0.5 text-sm text-neutral-600">{n.text}</p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <Button className="mt-2 h-11 w-full text-base" onClick={close}>Zavrieť</Button>
      </div>
    </dialog>
  )
}
