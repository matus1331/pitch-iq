/** Drawn players to pick from; the pictures are public/avatars/<id>.jpg, made from the SVGs in docs/superpowers/specs/2026-12-22-avatary. */
export const CARICATURES = [
  { id: 'haaland', name: 'Haaland' },
  { id: 'bruno', name: 'Bruno' },
  { id: 'rice', name: 'Rice' },
  { id: 'saka', name: 'Saka' },
  { id: 'palmer', name: 'Palmer' },
  { id: 'virgil', name: 'Van Dijk' },
  { id: 'isak', name: 'Isak' },
  { id: 'gyokeres', name: 'Gyökeres' },
  { id: 'donnarumma', name: 'Donnarumma' },
  { id: 'doku', name: 'Doku' },
]

export const isPhoto = (value: string | undefined) => !!value?.startsWith('data:')

/** Picture for a saved avatar; undefined (nothing saved, or a name this version does not know) means the letter. */
export const avatarSrc = (value: string | undefined) =>
  isPhoto(value) ? value : CARICATURES.some((c) => c.id === value) ? `/avatars/${value}.jpg` : undefined

/** First character of the nickname; spread, so an emoji is not cut in half. */
export const initial = (nickname: string) => ([...nickname.trim()][0] ?? '?').toLocaleUpperCase('sk')

/** The square cut out of a w × h photo, in photo pixels: zoom 1 is the biggest one that fits. The centre is moved so it stays inside. */
export function cropOf(w: number, h: number, zoom: number, cx: number, cy: number) {
  const size = Math.min(w, h) / Math.max(1, zoom)
  const x = Math.min(Math.max(cx - size / 2, 0), w - size)
  const y = Math.min(Math.max(cy - size / 2, 0), h - size)
  return { x, y, size, cx: x + size / 2, cy: y + size / 2 }
}
