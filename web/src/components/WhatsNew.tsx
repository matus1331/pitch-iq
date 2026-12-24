import { Crown, ListOrdered, UserRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Trophy } from '@/components/TrophyCabinet'
import { Button } from '@/components/ui/button'
import { useSession } from '@/lib/data'

/**
 * The news of the latest release. For the next one, replace the texts, `id` and `released` (the day it goes live):
 * everybody who had an account before that day sees the window once per device.
 */
const NEWS = {
  id: '2026-12-profil',
  released: '2026-12-23',
  // Grouped by where to find it, with the icon and name from the bottom menu.
  places: [
    { label: 'PL a LM', Icon: Crown, items: [
      { to: '/', title: 'Neodohrané zápasy sú hore', text: 'Výsledky a body nájdeš hneď pod nimi.' },
    ] },
    { label: 'Profil', Icon: UserRound, items: [
      { to: '/profil', title: 'Avatar', text: 'Vyber si karikatúru alebo vlastnú fotku.' },
      { to: '/profil', title: 'Vitrína', text: 'Tvoje trofeje za každú sezónu.' },
      { to: '/profil?sekcia=stats', title: 'Štatistiky', text: 'Ako trafíš víťaza, remízu aj skóre.' },
      { to: '/profil?sekcia=badges', title: 'Odznaky', text: 'Zbieraj ich za tipy, od bronzu po zlato.' },
    ] },
    { label: 'Tabuľky', Icon: ListOrdered, items: [
      { to: '/tabulky', title: 'Profily kamošov', text: 'Ťukni na meno a pozri si ich úspechy.' },
    ] },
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
                    <Link to={n.to} onClick={close} className="block rounded-md py-1.5 focus-visible:outline-2">
                      <span className="block leading-tight font-semibold underline decoration-neutral-300 underline-offset-4">{n.title}</span>
                      <span className="mt-0.5 block text-sm text-neutral-600">{n.text}</span>
                    </Link>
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
