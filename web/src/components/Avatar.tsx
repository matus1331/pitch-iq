import { avatarSrc, initial } from '@/lib/avatar'
import { CLUB_COLORS, type ClubColors, NEUTRAL_COLORS } from '@/lib/clubColors'
import { useAvatars, useProfiles, useTeams } from '@/lib/data'

/** A round picture, or the first letter of the nickname. Decorative: the nickname is always next to it. */
export function AvatarFace({ value, nickname, colors, className }: { value: string | undefined; nickname: string; colors: ClubColors; className: string }) {
  const src = avatarSrc(value)
  if (src) return <img src={src} alt="" loading="lazy" className={`shrink-0 rounded-full object-cover ${className}`} />
  return (
    <span aria-hidden style={{ background: colors.primary, color: colors.text }}
      className={`@container inline-grid shrink-0 place-items-center rounded-full ${className}`}>
      <span className="font-heading text-[55cqw] leading-none font-normal">{initial(nickname)}</span>
    </span>
  )
}

/** Any player's avatar. When avatars cannot be loaded, everybody has their letter. */
export function Avatar({ userId, className = 'size-7' }: { userId: string; className?: string }) {
  const p = useProfiles().data?.find((x) => x.id === userId)
  const club = useTeams().data?.byId.get(p?.club_team_id ?? -1)
  const value = useAvatars().data?.get(userId)
  return <AvatarFace value={value} nickname={p?.nickname ?? ''} colors={(club && CLUB_COLORS[club.short_name]) || NEUTRAL_COLORS} className={className} />
}
