import { useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Pencil } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AvatarFace } from '@/components/Avatar'
import { Button } from '@/components/ui/button'
import { avatarSrc, CARICATURES, cropOf, isPhoto } from '@/lib/avatar'
import type { ClubColors } from '@/lib/clubColors'
import { type Profile, useAvatars } from '@/lib/data'
import { errorText, supabase } from '@/lib/supabase'

const PHOTO_PX = 192
const BAD_FILE = 'Tento súbor sa nedá otvoriť. Vyber fotku JPG alebo PNG.'

/** Read as a data: URL, because the Content-Security-Policy does not allow blob: pictures. */
const openPhoto = (file: File) => new Promise<HTMLImageElement>((resolve, reject) => {
  const reader = new FileReader()
  reader.onerror = reject
  reader.onload = () => {
    const img = new Image()
    img.onerror = reject
    img.onload = () => (img.naturalWidth && img.naturalHeight ? resolve(img) : reject(new Error('empty picture')))
    img.src = reader.result as string
  }
  reader.readAsDataURL(file)
})

/** My avatar in the profile; tapping it opens the choice of a letter, a caricature or an own photo. */
export function AvatarPicker({ profile, colors, children }: { profile: Profile; colors: ClubColors; children?: ReactNode }) {
  const qc = useQueryClient()
  const value = useAvatars().data?.get(profile.id)
  const dialog = useRef<HTMLDialogElement>(null)
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(next: string | null) {
    setBusy(true)
    setError(null)
    const { error } = next == null
      ? await supabase.from('avatars').delete().eq('user_id', profile.id)
      : await supabase.from('avatars').upsert({ user_id: profile.id, value: next })
    setBusy(false)
    if (error) return setError(errorText(error))
    qc.setQueryData<Map<string, string>>(['avatars'], (old) => {
      const all = new Map(old)
      if (next == null) all.delete(profile.id)
      else all.set(profile.id, next)
      return all
    })
    qc.invalidateQueries({ queryKey: ['avatars'] })
    dialog.current?.close()
    toast.success('Avatar uložený')
  }

  async function pick(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = '' // so the same photo can be picked again
    if (!file) return
    setError(null)
    try { setPhoto(await openPhoto(file)) } catch { setError(BAD_FILE) }
  }

  const tile = 'flex flex-col items-center gap-1 rounded-lg py-1.5 text-xs focus-visible:outline-2 has-[:focus-visible]:outline-2 disabled:opacity-60'
  const face = (on: boolean) => `size-16 ${on ? 'ring-3 ring-neutral-900 ring-offset-2' : ''}`
  const letter = !avatarSrc(value)
  return (
    <>
      <button type="button" aria-label="Zmeniť avatar" onClick={() => dialog.current?.showModal()}
        className="relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2">
        <AvatarFace value={value} nickname={profile.nickname} colors={colors} className="size-20 ring-2 ring-[var(--club-text)]" />
        {children}
        <span className="absolute -top-1 -right-1 grid size-7 place-items-center rounded-full bg-white text-neutral-900 shadow" aria-hidden>
          <Pencil className="size-3.5" />
        </span>
      </button>

      <dialog ref={dialog} aria-labelledby="avatar-nadpis" onClose={() => { setPhoto(null); setError(null) }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-white text-neutral-900 backdrop:bg-black/70">
        <div className="scarf h-3" aria-hidden />
        <div className="p-4">
          <h2 id="avatar-nadpis" className="font-heading mb-3 text-3xl leading-tight">{photo ? 'Uprav výrez' : 'Vyber si avatar'}</h2>
          {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {photo ? <Cropper photo={photo} busy={busy} onSave={save} onBack={() => { setPhoto(null); setError(null) }} /> : (
            <>
              <div className="grid grid-cols-4 gap-x-1 gap-y-2">
                <button type="button" className={tile} aria-pressed={letter} disabled={busy} onClick={() => save(null)}>
                  <AvatarFace value={undefined} nickname={profile.nickname} colors={colors} className={face(letter)} />
                  Písmeno
                </button>
                {CARICATURES.map((c) => (
                  <button key={c.id} type="button" className={tile} aria-pressed={value === c.id} disabled={busy} onClick={() => save(c.id)}>
                    <AvatarFace value={c.id} nickname={c.name} colors={colors} className={face(value === c.id)} />
                    {c.name}
                  </button>
                ))}
                <label className={`${tile} cursor-pointer`}>
                  <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => pick(e.currentTarget)} />
                  {isPhoto(value)
                    ? <AvatarFace value={value} nickname={profile.nickname} colors={colors} className={face(true)} />
                    : <span className="grid size-16 place-items-center rounded-full border-2 border-dashed border-neutral-500 text-neutral-600"><ImagePlus className="size-6" aria-hidden /></span>}
                  Vlastná fotka
                </label>
              </div>
              <Button variant="outline" className="mt-4 h-11 w-full text-base" onClick={() => dialog.current?.close()}>Zavrieť</Button>
            </>
          )}
        </div>
      </dialog>
    </>
  )
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

function Cropper({ photo, busy, onSave, onBack }: { photo: HTMLImageElement; busy: boolean; onSave: (jpeg: string) => void; onBack: () => void }) {
  const { naturalWidth: w, naturalHeight: h } = photo
  const [view, setView] = useState({ zoom: 1, cx: w / 2, cy: h / 2 })
  const last = useRef({ x: 0, y: 0 })
  const crop = cropOf(w, h, view.zoom, view.cx, view.cy)
  const pct = (n: number) => `${(n / crop.size) * 100}%`
  /** Move the cut-out by a part of its own size. */
  const move = (dx: number, dy: number) => setView((v) => {
    const c = cropOf(w, h, v.zoom, v.cx, v.cy)
    const { cx, cy } = cropOf(w, h, v.zoom, c.cx + dx * c.size, c.cy + dy * c.size)
    return { ...v, cx, cy }
  })

  function save() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = PHOTO_PX
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#ffffff' // JPEG has no transparency
    ctx.fillRect(0, 0, PHOTO_PX, PHOTO_PX)
    ctx.drawImage(photo, crop.x, crop.y, crop.size, crop.size, 0, 0, PHOTO_PX, PHOTO_PX)
    // Redrawing also drops the location and other details stored in the photo.
    onSave(canvas.toDataURL('image/jpeg', 0.82))
  }

  return (
    <>
      <div role="group" tabIndex={0} aria-label="Výrez fotky, posúvaj ho prstom alebo šípkami"
        className="relative mx-auto aspect-square w-full max-w-72 cursor-grab touch-none overflow-hidden rounded-lg bg-white select-none focus-visible:outline-2 focus-visible:outline-offset-2 active:cursor-grabbing"
        onPointerDown={(e) => {
          if (!e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          last.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          const side = e.currentTarget.clientWidth
          move((last.current.x - e.clientX) / side, (last.current.y - e.clientY) / side)
          last.current = { x: e.clientX, y: e.clientY }
        }}
        onKeyDown={(e) => {
          const step = ARROWS[e.key]
          if (!step) return
          e.preventDefault()
          move(step[0] * 0.05, step[1] * 0.05)
        }}>
        <img src={photo.src} alt="" draggable={false} className="pointer-events-none absolute max-w-none"
          style={{ width: pct(w), height: pct(h), left: pct(-crop.x), top: pct(-crop.y) }} />
        <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgb(0_0_0/0.55)]" aria-hidden />
      </div>
      <label className="mt-4 flex items-center gap-3 text-sm font-semibold">
        Priblíženie
        <input type="range" min={1} max={4} step={0.01} value={view.zoom} className="h-11 flex-1 accent-neutral-900"
          onChange={(e) => setView({ zoom: Number(e.target.value), cx: crop.cx, cy: crop.cy })} />
      </label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11 text-base" disabled={busy} onClick={onBack}>Späť</Button>
        <Button className="h-11 text-base" disabled={busy} onClick={save}>Uložiť fotku</Button>
      </div>
    </>
  )
}
