import { describe, expect, it } from 'vitest'
import { isOutdated } from './version'

const page = (js: string, css = 'index-a.css') =>
  `<link rel="stylesheet" href="/assets/${css}"><script type="module" src="/assets/${js}"></script><div id="root"></div>`
const running = ['/assets/index-a.js', '/assets/index-a.css']

describe('isOutdated', () => {
  it('is false while the server has the running files', () => expect(isOutdated(page('index-a.js'), running)).toBe(false))
  it('is true after a release, even when only the styles changed', () => {
    expect(isOutdated(page('index-b.js'), running)).toBe(true)
    expect(isOutdated(page('index-a.js', 'index-b.css'), running)).toBe(true)
  })
  it('ignores a page that is not the app (hotel wifi login) and a dev server without built files', () => {
    expect(isOutdated('<h1>Wi-Fi login</h1>', running)).toBe(false)
    expect(isOutdated(page('index-b.js'), [])).toBe(false)
  })
})
