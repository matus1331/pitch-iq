import { ArrowLeft } from 'lucide-react'
import { useEffect } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { PlayerProfile } from '@/components/PlayerProfile'
import { CardsSkeleton } from '@/components/Skeleton'
import { type Profile, useProfiles } from '@/lib/data'

/** /hrac/:id, another player's profile; opened from any place that lists players. */
export function Player({ me }: { me: Profile }) {
  const { id } = useParams()
  const profiles = useProfiles()
  const navigate = useNavigate()
  // Opened from the middle of a long list; the router keeps the scroll position.
  // Braces matter: newer browsers return a promise from scrollTo, which React would take for a cleanup.
  useEffect(() => { window.scrollTo(0, 0) }, [id])
  if (id === me.id) return <Navigate to="/profil" replace />
  const profile = profiles.data?.find((p) => p.id === id)
  return (
    <section>
      {/* A link opened directly has no page to go back to; the router counts its pages in history.state.idx. */}
      <button className="mb-2 inline-flex items-center gap-2 py-1 font-semibold underline underline-offset-4"
        onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/tabulky'))}>
        <ArrowLeft className="size-4" aria-hidden /> Späť
      </button>
      {profile ? <PlayerProfile key={profile.id} profile={profile} mine={false} />
        : profiles.data ? <p className="rounded-xl bg-black/25 p-3">Tohto hráča sme nenašli. Vyber si ho v záložke Tabuľky.</p>
        : <CardsSkeleton />}
    </section>
  )
}
