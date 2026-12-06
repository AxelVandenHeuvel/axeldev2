import assert from 'node:assert/strict'
import test from 'node:test'

import { GLYPHS, MAX_RUN, MIN_GAP, gapBetween, layoutStars, symbolCount } from './starField.js'

test('no sparkle is more than three symbols long', () => {
  for (const glyph of GLYPHS) assert.ok(symbolCount(glyph) <= MAX_RUN, glyph)
})

test('sparkles keep their distance, so none run together', () => {
  const stars = layoutStars()
  assert.ok(stars.length >= 30, `only ${stars.length} stars placed`)
  for (const [i, a] of stars.entries()) {
    for (const b of stars.slice(i + 1)) assert.ok(gapBetween(a, b) >= MIN_GAP, `${a.glyph} and ${b.glyph}`)
  }
})

test('the layout is the same every time', () => {
  assert.deepEqual(layoutStars(), layoutStars())
})
