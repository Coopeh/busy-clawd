import { BESIDE_HIM, lettingGo } from './held'
import { BLUE, dotted, eyes, GOLD, GRAY, HAND, hand, INK, paint, PALE, r, RED, STEP } from './pixels'
import type { Pastime } from './idles'
import { drifts, during, headphones, him, listening, note, PINK, seated, thing, walking, wave } from './pose'

// What he does while music plays, and at no other time. Each starts and ends with him just standing there, like any idle. Just
// inside that he has his headphones on and nothing else going on, so that while the music lasts one can follow another from
// there to there without a jump.

/** Tenths of a second his headphones take to come up, and to go. */
export const MUSIC_EDGE = 6
/** And how long he then takes to get going, and to stop. */
export const MUSIC_RAMP = 12
const LASTS = 88
/** The wood of his chair, and what it is padded with. */
export const CHAIR = '#8f5d3b'
const [FRAME, CUSHION] = [CHAIR, '#5a6f66']

/** `on` is how far up his headphones are, and `go` how much he is at it, both from 0 to 1. `u` counts from when he begins. */
const toMusic =
  (draw: (on: number, go: number, u: number) => void) =>
  (t: number): void =>
    draw(during(t, 0, LASTS, MUSIC_EDGE) * paint.into, during(t, MUSIC_EDGE, LASTS - MUSIC_EDGE, MUSIC_RAMP), t - MUSIC_EDGE)

// ---- In a terminal ----
// There he is a few characters across, so all of it goes by whole steps: he puts his note down and the large headphones on that
// he listens to music in there, and the notes that go up beside him are each on their way for as long as he is fully at it.

/** `figure` draws him, with `go` and `u` as above and `beat` once he is fully at it; `before` and `after` what is behind and in front of him. */
type Booth = { figure: (go: number, u: number, beat: boolean) => void; before?: (go: number, u: number) => void; after?: (go: number, u: number, beat: boolean) => void }
const coarsely =
  ({ figure, before, after }: Booth) =>
  (t: number): void => {
    const on = during(t, 0, LASTS, MUSIC_EDGE) * paint.into
    const go = during(t, MUSIC_EDGE, LASTS - MUSIC_EDGE, MUSIC_RAMP)
    const u = t - MUSIC_EDGE
    const beat = go === 1 && paint.into === 1
    before?.(go, u)
    lettingGo(during(t, 0, LASTS, 4) * paint.into, BESIDE_HIM, () => figure(go, u, beat))
    const [x, y] = paint.head
    headphones(x, y, Math.min(1, on / 0.8), (on - 0.8) / 0.2)
    ;[MUSIC_EDGE + 4, MUSIC_EDGE + 28, MUSIC_EDGE + 52].forEach(from => drifts(t - from))
    after?.(go, u, beat)
  }
/** His eyes, `dx` along and `down` lower. Shut, each has a character for itself, or the band would be in there with one of them. */
const coarseEyes = (isShut: boolean, down: number, dx = 0): void => (isShut ? eyes(17 + dx, 32 + down, 'shut', 12) : eyes(16 + dx, 32 + down, 'open', 14))

/** A step to one side and back on the beat, a nod on every other, and the arm on that side up over his headphones. */
const coarseDance = coarsely({
  figure: (go, u, beat) => {
    const side = beat ? Math.sign(wave(u, 16)) : 0
    const down = beat && wave(u, 8) > 0.2 ? STEP : 0
    const dx = side > 0 ? STEP : 0
    him({ look: 'none', squash: down, dx, left: side > 0 ? 12 : 0, right: side < 0 ? 12 : 0, feet: walking(u / 2, beat) })
    coarseEyes(false, down, dx)
  },
})
/** Behind a deck with a record on it that goes round, and his hand on the record, back and forth. */
const coarseDj = coarsely({
  figure: (_, u, beat) => {
    const down = beat && wave(u, 6) > 0.2 ? STEP : 0
    him({ look: 'none', squash: down })
    coarseEyes(false, down)
  },
  after: (go, u, beat) => {
    if (go === 0) return
    // Up from behind the message box, by whole characters.
    const y = 40 + 2 * STEP * Math.round(1 - go)
    // The record is two characters of black, with a light dot that goes round it: two colors in each, as a character can have.
    const at = Math.floor(u / 2) % 4
    const record = [at === 0 ? 'wkkk' : at === 1 ? 'kkwk' : 'kkkk', at === 2 ? 'kkkw' : at === 3 ? 'kwkk' : 'kkkk']
    thing(() => dotted(12, y, [`${record[0]}gggggggg`, `${record[1]}ggrgygbg`], { g: GRAY, k: INK, w: PALE, r: RED, y: GOLD, b: BLUE }), 8)
    if (beat) dotted(Math.floor(u / 3) % 2 === 0 ? 14 : 16, y - STEP, ['hh'], { h: HAND })
  },
})
/** Sat back in an armchair, his eyes shut, and his head going with the music. */
const coarseAudiophile = coarsely({
  before: go => {
    if (go === 0) return
    // Wider than his headphones, so its wings and arms show past them, and lower than anything on his head.
    const wing = `ff${'c'.repeat(20)}ff`
    const arm = `ff${'.'.repeat(20)}ff`
    thing(() => dotted(0, 28 + 2 * STEP * Math.round(3 * (1 - go)), [wing, wing, arm, arm, arm], { f: FRAME, c: CUSHION }), 24)
  },
  figure: (go, u, beat) => {
    const down = Math.round(4 * go * paint.into)
    seated(down, 0, down > 2 ? 'shut' : 'open', beat && Math.floor(u / 4) % 2 === 1 ? 2 : 0)
  },
})
/** All of his head going down and up, a whole character, hard and fast. */
const coarseHeadbang = coarsely({
  figure: (go, u, beat) => {
    const down = beat && wave(u, 5) > 0 ? 2 * STEP : 0
    him({ look: 'none', squash: down })
    coarseEyes(go > 0.5, down)
  },
})
/** In the app or in a terminal, whichever he is drawn in. */
const either =
  (fine: (t: number) => void, coarse: (t: number) => void) =>
  (t: number): void =>
    (paint.isCoarse ? coarse : fine)(t)

/** Notes rising on either side of his head, while he is fully at it. */
const notes = (go: number, u: number): void => {
  if (paint.into < 1 || go < 1) return
  ;([[2, 0, GOLD], [42, 8, BLUE], [3, 16, PINK]] as const).forEach(([x, from, color]) => {
    const v = (((u + from) % 24) + 24) % 24
    if (v < 16) note(x + wave(v, 12), 28 - v, v > 1.5 && v < 14.5, color)
  })
}

/** A bob on every beat, an arm up and then the other, a step, and a little sway. */
const dance = toMusic((on, go, u) => {
  const nod = 0.75 * go * (1 + wave(u, 8))
  const lean = go * wave(u, 16)
  const dx = go * wave(u, 48)
  listening(on, nod, dx + lean, () =>
    him({ look: go > 0.5 ? 'happy' : 'open', squash: nod, lean, dx, left: 11 * go * Math.max(0, wave(u, 16)), right: 11 * go * Math.max(0, -wave(u, 16)), feet: walking(u / 2, go > 0.5) }),
  )
  notes(go, u)
})

/** Nodding over a little deck, one hand scratching the record. */
const dj = toMusic((on, go, u) => {
  const nod = go * (1 + wave(u, 8))
  listening(on, nod, 0, () => him({ squash: nod, left: -4 * go }))
  if (go === 0) return
  thing(() => {
    const y = Math.round(41 + 10 * (1 - go))
    r(8, y + 2, 34, 5, GRAY)
    r(11, y, 18, 2, INK)
    r(19, y, 2, 1, RED)
    r(32, y + 3, 2, 2, GOLD)
    r(36, y + 3, 2, 2, BLUE)
    hand(14 + 5 * go * wave(u, 6), y - 2)
  }, 12)
  notes(go, u)
})

/** Sat back in a chair, his eyes shut, tapping a foot. */
const audiophile = toMusic((on, go, u) => {
  const down = Math.round(4 * go * paint.into)
  if (go > 0) {
    thing(() => {
      const y = 30 + 18 * (1 - go)
      r(5, y, 38, 3, FRAME)
      r(3, y + 3, 4, 15, FRAME)
      r(41, y + 3, 4, 15, FRAME)
      r(7, y + 3, 34, 15, CUSHION)
      // Its arms, a little further out than his.
      r(0, y + 11, 4, 3, FRAME)
      r(44, y + 11, 4, 3, FRAME)
    }, 18)
  }
  listening(on, Math.min(3, down), 0, () => seated(down, 0, down > 2 ? 'shut' : 'open', Math.floor(u / 4) % 2 === 0 ? 0 : 2))
})

/** Head and all going down and up, hard and fast, his arms by his sides. */
const headbang = toMusic((on, go, u) => {
  const nod = 2.5 * go * (1 + wave(u, 6))
  const lean = 1.5 * go * wave(u, 12)
  listening(on, nod, lean, () => him({ look: go > 0.5 ? 'shut' : 'open', squash: nod, lean, left: -2 * go, right: -2 * go }))
})

export const JAMS: readonly Pastime[] = [
  { id: 'dance', name: 'Dances to your music', lasts: LASTS, still: 20, draw: either(dance, coarseDance) },
  { id: 'dj', name: 'DJs along', lasts: LASTS, still: 20, draw: either(dj, coarseDj) },
  { id: 'audiophile', name: 'Sits back and listens', lasts: LASTS, still: 40, draw: either(audiophile, coarseAudiophile) },
  { id: 'headbang', name: 'Headbangs', lasts: LASTS, still: 20, draw: either(headbang, coarseHeadbang) },
]
