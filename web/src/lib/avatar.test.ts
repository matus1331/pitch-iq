import { expect, test } from 'vitest'
import { avatarSrc, CARICATURES, cropOf, initial } from './avatar'

test('the letter is the first whole character, in capitals', () => {
  expect(initial('matty')).toBe('M')
  expect(initial('ďuri')).toBe('Ď')
  expect(initial('🦁 lev')).toBe('🦁')
})

test('unknown avatars fall back to the letter', () => {
  expect(avatarSrc(undefined)).toBeUndefined()
  expect(avatarSrc('ronaldo')).toBeUndefined()
  expect(avatarSrc('data:image/jpeg;base64,AA==')).toBe('data:image/jpeg;base64,AA==')
})

test('every caricature has its picture and a name the database accepts', () => {
  const files = import.meta.glob('/public/avatars/*.jpg')
  for (const { id } of CARICATURES) {
    expect(id).toMatch(/^[a-z]{1,20}$/)
    expect(files).toHaveProperty([`/public${avatarSrc(id)}`])
  }
})

test('the crop starts as the biggest centred square', () => {
  expect(cropOf(4000, 3000, 1, 2000, 1500)).toMatchObject({ x: 500, y: 0, size: 3000 })
  expect(cropOf(3000, 4000, 1, 1500, 2000)).toMatchObject({ x: 0, y: 500, size: 3000 })
  expect(cropOf(80, 60, 2, 40, 30)).toMatchObject({ x: 25, y: 15, size: 30 })
})

test('the crop never leaves the photo', () => {
  for (const zoom of [0.5, 1, 1.7, 4]) for (const cx of [-999, 0, 50, 9999]) for (const cy of [-999, 0, 50, 9999]) {
    const c = cropOf(300, 200, zoom, cx, cy)
    expect(Math.min(c.x, c.y)).toBeGreaterThanOrEqual(0)
    expect(c.x + c.size).toBeLessThanOrEqual(300)
    expect(c.y + c.size).toBeLessThanOrEqual(200)
  }
})
