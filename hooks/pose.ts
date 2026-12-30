import { body, CLAY, dressed, ease, eyes, GRAY, HAND, HEIGHT, INK, legs, LINE, paint, PALE, r, STEP, stub } from './pixels'
import type { Look } from './pixels'

// How he stands and sits, and what goes with him, for whatever he passes the time with.

export const PINK = '#ee8fb4'

/** Up over the first moments of a pastime, back down over its last. */
export const during = (t: number, from: number, to: number, soft = 4): number => ease(t, from, from + soft) - ease(t, to - soft, to)
export const wave = (t: number, period: number): number => Math.sin((t / period) * Math.PI * 2)
export const isIn = (t: number, from: number, to: number): boolean => t >= from && t < to

export type Pose = {
  look?: Look | 'none'
  /** Where he is looking, in pixels off straight ahead. */
  ex?: number
  ey?: number
  /** How high each arm is raised. */
  left?: number
  right?: number
  /** How much he gives, or, below zero, stretches. */
  squash?: number
  /** How far his body leans off his feet, and how far all of him has moved. */
  lean?: number
  dx?: number
  /** How far each foot is off the ground. */
  feet?: readonly [number, number, number, number]
  /** How far each foot has slid along from under him, and what he has on it. */
  slid?: readonly [number, number, number, number]
  shoe?: (x: number, up: number) => void
  /** How flat on his face he lies, from 0 to 1, with his feet out behind him to the right. */
  flat?: number
  /** How far his mouth is open, and where the top of it is, if nothing is in its way there. */
  mouth?: readonly [size: number, y: number]
}
export const him = ({ look = 'open', ex = 0, ey = 0, left = 0, right = 0, squash = 0, lean = 0, dx = 0, feet = [0, 0, 0, 0], slid = [0, 0, 0, 0], shoe, flat = 0, mouth }: Pose = {}): void => {
  const { into } = paint
  const at = (dx + lean) * into
  const give = Math.round(squash * into)
  ;([2, 6, 16, 20] as const).forEach((q, i) => {
    const x = 12 + dx * into + q + Math.round((slid[i] ?? 0) * into)
    const up = Math.round((feet[i] ?? 0) * into)
    // In a terminal a foot is a single dot, so it is either on the ground or not to be seen.
    if (paint.isCoarse) return up < 2 ? r(12 + at + q, 43, 2, 5, CLAY) : undefined
    r(x, 43, 2, 5 - up, CLAY)
    shoe?.(x, up)
  })
  const lies = flat * into
  /** Somewhere on him as he stands, on its way to where it is as he lies there. */
  const to = (stands: number, down: number): number => stands + (down - stands) * lies
  const top = Math.round(to(28 + give, 40))
  if (lies > 0.5) [41, 45].forEach(y => r(36 + at, y, (lies - 0.5) * 12, 2, CLAY))
  stub(8 + at, to(36 - left * into + give, 44))
  // This one is under him then.
  stub(to(35, 29) + at, to(36 - right * into + give, 44), true)
  body(12 + at, top, Math.round(to(44, 48)) - top)
  // It is under whatever is on his face.
  if (mouth !== undefined && dressed.isCovered !== true) {
    const [size, y] = mouth
    r(24 - size / 2, dressed.mouth === undefined ? y : 28 + give + dressed.mouth - size, size, size, INK)
  }
  // Flat on his face there is nothing of it to see in a terminal.
  if (look !== 'none' && !(paint.isCoarse && lies > 0.5 && look === 'shut')) eyes(16 + at + (paint.isCoarse ? Math.max(-2, Math.min(2, ex)) : ex) * into, top + 4 - Math.round(2 * lies) + ey * into, into < 0.5 ? 'open' : look, 14)
}
/** Something he has with him, which goes down behind the message box as he puts it away, or off over the top. */
export const thing = (draw: () => void, away = 24): void => {
  const { drop } = paint
  paint.drop += away * (1 - paint.into)
  draw()
  paint.drop = drop
}
/** A step every other tenth of a second, for his feet as he walks. */
export const walking = (t: number, isWalking: boolean): readonly [number, number, number, number] => {
  const up = (side: number): number => (isWalking && Math.floor(t / 2) % 2 === side ? 2 : 0)

  return [up(0), up(1), up(0), up(1)]
}

/** Only its head, as it comes and goes. */
export const note = (x: number, y: number, isWhole: boolean, color = LINE): void => {
  r(x, y + 4, 3, 2, color)
  if (!isWhole) return
  r(x + 2, y, 1, 5, color)
  r(x + 3, y, 2, 1, color)
}

/** His headphones in the app, which are smaller. */
const inApp = (x: number, y: number): void => {
  r(12 + x, y - 1, 24, 2, GRAY)
  r(10 + x, y, 2, 4, GRAY)
  r(36 + x, y, 2, 4, GRAY)
  r(9 + x, y + 3, 4, 6, PALE)
  r(35 + x, y + 3, 4, 6, PALE)
}
/**
 * Him as `figure` draws him, with his headphones `on`, from 0 to 1, his head `nod` pixels down and `x` to one side. With
 * something on his ears he goes without.
 */
export const listening = (on: number, nod: number, x: number, figure: () => void): void => {
  const at = x * paint.into
  const y = 27 + Math.round(nod * paint.into) + 23 * (1 - on)
  const { hat } = dressed
  const has = hat?.isOnEars !== true
  // They come up behind him and go down there again, so they never just appear on his head.
  if (has && on < 1) inApp(at, y)
  figure()
  if (!has || on < 1) return
  inApp(at, y)
  // They go under a hat.
  hat?.draw(hat.x, hat.y)
  dressed.over?.()
}
/** Him sat down `down` pixels, up to 4, his eyes `ex` off straight ahead, and one toe `tap` pixels up. */
export const seated = (down: number, ex = 0, look: Look = 'open', tap = 0): void => {
  if (down === 0) return him({ look })
  // His body comes down over his legs, and then his toes poke out.
  legs(12, 44)
  stub(8, 35 + down)
  stub(35, 35 + down, true)
  body(12, Math.min(31, 28 + down), down === 4 ? 17 : 16)
  if (down === 4) {
    r(14, 46, 5, 2, HAND)
    r(29, 46 - tap, 5, 2, HAND)
  }
  // In a terminal shut ones each have a character for themselves, as he has them everywhere there.
  if (paint.isCoarse && look === 'shut') eyes(17 + ex, Math.min(35, 32 + down), look, 12)
  else eyes(16 + ex, Math.min(35, 32 + down), look, 14)
}

// What he wears to listen to music in a terminal, and the notes that go up beside him then.

/** A blue that nothing else on him has, and a darker one for the cushions. */
export const [SHELL, CUSHION] = ['#3d8bfd', '#1f4e9e'] as const
/** Two notes with a beam over them, spelled out in dots, and how long they are on their way. A real one from the font is two characters wide in some terminals. */
const TUNE = ['.####', '.#..#', '##.##'] as const
const DRIFTS = 24
/** One such pair on its way up beside him. The beam comes last, and goes first. */
export const drifts = (u: number): void => {
  if (u <= 0 || u >= DRIFTS || paint.into < 1) return
  const [left, top] = [48 + 2 * Math.round(u / 5 + wave(u, 12)), 24 - STEP * Math.round((6 * u) / DRIFTS)]
  const rows = Math.min(u, DRIFTS - u) < 1.5 ? 2 : TUNE.length
  TUNE.forEach((row, j) => {
    if (j >= TUNE.length - rows) for (const run of row.matchAll(/#+/g)) r(left + run.index * 2, top + j * STEP, run[0].length * 2, STEP, SHELL)
  })
}
/**
 * His headphones, by the top left of his head: two large cups, and the band. That goes round over his head, or under his hat, and then it only shows on the
 * two corners of his head. Further in it would be in a character with his eyes as he nods, and further out in one with the brim of a hat, and both of those
 * have two colors already. `up` is how far the cups have come, and `closes` how far the band has from either side, from 0 to 1.
 */
export const headphones = (x: number, y: number, up: number, closes: number): void => {
  const top = y + STEP + STEP * Math.round(((HEIGHT - y - STEP) * (1 - up)) / STEP)
  ;([[x - 4, x - 8], [x + 24, x + 28]] as const).forEach(([inner, outer]) => {
    r(inner, top, 4, 3 * STEP, CUSHION)
    r(outer, top, 4, 3 * STEP, SHELL)
  })
  if (closes <= 0) return
  if (dressed.hat !== undefined) return [x, x + 20].forEach(q => r(q, y, 4, STEP, SHELL))
  // By whole characters: with an end of it halfway through one, the top of his head in there would turn blue.
  const long = 2 + 4 * Math.round(3 * Math.min(1, closes))
  ;[x - 4, x + 24].forEach(q => r(q, y, 4, STEP, SHELL))
  r(x - 2, y - STEP, long, STEP, SHELL)
  r(x + 26 - long, y - STEP, long, STEP, SHELL)
}
