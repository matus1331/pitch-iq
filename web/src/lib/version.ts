import { toast } from 'sonner'

/** True when the server's page no longer uses the files this page runs on. Other pages (a wifi login) do not count. */
export function isOutdated(html: string, running: string[]) {
  return html.includes('id="root"') && running.some((file) => !html.includes(file))
}

/**
 * A phone keeps an installed app in memory for days and returning to it loads nothing, so a release would stay unseen
 * until the app is closed. On every return ask the server, and offer a reload: not by itself, it could drop a half-typed tip.
 */
export function watchVersion() {
  // Built file names carry a hash of their content. The dev server has none, so nothing is ever outdated there.
  const running = [...document.querySelectorAll('script[src^="/assets/"], link[rel="stylesheet"][href^="/assets/"]')]
    .map((el) => el.getAttribute('src') ?? el.getAttribute('href')!)
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return
    try {
      const res = await fetch('/', { cache: 'no-store' })
      if (!res.ok || !isOutdated(await res.text(), running)) return
      // One id: more returns do not pile up more messages.
      toast('Je tu nová verzia PitchIQ', { id: 'version', duration: Infinity, action: { label: 'Obnoviť', onClick: () => location.reload() } })
    } catch { /* offline: the next return asks again */ }
  })
}
