import { BESIDE_HIM, lettingGo } from './held'
import { BLUE, eyes, GOLD, GRAY, hand, INK, paint, r, RED, STEP } from './pixels'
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
const [FRAME, CUSHION] = ['#8f5d3b', '#5a6f66']

/** `on` is how far up his headphones are, and `go` how much he is at it, both from 0 to 1. `u` counts from when he begins. */
const toMusic =
  (draw: (on: number, go: number, u: number) => void) =>
  (t: number): void =>
    draw(during(t, 0, LASTS, MUSIC_EDGE) * paint.into, during(t, MUSIC_EDGE, LASTS - MUSIC_EDGE, MUSIC_RAMP), t - MUSIC_EDGE)

/**
 * The same in a terminal, where there is no room for a chair, a deck or his arms going up: he puts his note down and his large
 * headphones on, as he does to listen to music there, and each of them is a nod of its own, `every` so many tenths of a second.
 * The notes that go up beside him are each on their way for as long as he is fully at it.
 */
const coarsely =
  (every: number, isShut: boolean, steps = false) =>
  (t: number): void => {
    const on = during(t, 0, LASTS, MUSIC_EDGE) * paint.into
    const go = during(t, MUSIC_EDGE, LASTS - MUSIC_EDGE, MUSIC_RAMP)
    const u = t - MUSIC_EDGE
    const down = go === 1 && paint.into === 1 && wave(u, every) > 0.2 ? STEP : 0
    lettingGo(during(t, 0, LASTS, 4) * paint.into, BESIDE_HIM, () => {
      him({ look: 'none', squash: down, ...(steps && { feet: walking(u / 2, go === 1) }) })
      // Shut, each has a character for itself, or the band would be in there with one of them.
      if (isShut && go > 0.5) eyes(17, 32 + down, 'shut', 12)
      else eyes(16, 32 + down, 'open', 14)
    })
    const [x, y] = paint.head
    headphones(x, y, Math.min(1, on / 0.8), (on - 0.8) / 0.2)
    ;[MUSIC_EDGE + 4, MUSIC_EDGE + 28, MUSIC_EDGE + 52].forEach(from => drifts(t - from))
  }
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
  { id: 'dance', name: 'Dances to your music', lasts: LASTS, still: 20, draw: either(dance, coarsely(8, false, true)) },
  { id: 'dj', name: 'DJs along', lasts: LASTS, still: 20, draw: either(dj, coarsely(6, false)) },
  { id: 'audiophile', name: 'Sits back and listens', lasts: LASTS, still: 40, draw: either(audiophile, coarsely(12, true)) },
  { id: 'headbang', name: 'Headbangs', lasts: LASTS, still: 20, draw: either(headbang, coarsely(4, true)) },
]
