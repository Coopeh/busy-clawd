import type { Track } from '../types'
import { ACROSS, marginFor } from './cells'
import type { Run } from './cells'
import type { Pastime } from './idles'
import type { Live } from './motion'
import { edge, HAND, HELPER_WIDTH, INK, paint, PAPER, PER_COLUMN, PER_ROW, r, WIDTH } from './pixels'
import { during, him, listening } from './pose'

// The sign he holds up for what is playing. The board is drawn like all of him, and the writing on it is real text laid over
// it, as there are no letters in his pixels.

const LASTS = 50
const RAISE = 4
/** The board: from this far inside his own space, and from the top of it down. It is two rows of writing high. */
const INSIDE = 1
const DEEP = 23

export const SIGN: Pastime = {
  id: 'sign',
  name: 'Holds up a sign',
  lasts: LASTS,
  draw: t => {
    const up = during(t, 0, LASTS, RAISE)
    listening(paint.into, 0, 0, () => him({ look: up > 0.5 ? 'happy' : 'open', left: 9 * up, right: 9 * up }))
    const high = up * paint.into
    if (high === 0) return
    // It comes down from over the top, and goes back there.
    const y = Math.round(INSIDE - (DEEP + 2) * (1 - high))
    edge(-11, y, WIDTH - INSIDE * 2, DEEP)
    r(-11, y, WIDTH - INSIDE * 2, DEEP, PAPER)
    r(9, y + DEEP, 2, 28 - y - DEEP, HAND)
    r(37, y + DEEP, 2, 28 - y - DEEP, HAND)
  },
}

/** What is to be written on the board just now: only while it is all the way up. */
export const signOf = ({ idle, swap }: Live): Track | undefined =>
  idle?.sign !== undefined && idle.away === undefined && swap === undefined && idle.t >= RAISE && idle.t < LASTS - RAISE ? idle.sign : undefined

export const linesOf = ({ title, artist }: Track): readonly string[] => (artist === '' ? [title] : [title, artist])
/** Where the writing goes, in his pixels from the left edge of his own space: across, and the top of each line. */
export const WRITING = { left: INSIDE + 1, width: WIDTH - (INSIDE + 1) * 2, tops: [0, 12] } as const

/** A line of the writing in the app, in its columns and rows. */
export type Written = { line: string; left: number; top: number; width: number }
/**
 * The writing in the app at this size, where `size` is how large he is drawn (1 as he always was). A line is one row high
 * whatever his size, so on a smaller board only the lines with room under them are there.
 */
export const writingAt = (track: Track, room: number, size: number): Written[] => {
  const [perColumn, perRow] = [PER_COLUMN / size, PER_ROW / size]
  const bottom = (INSIDE + DEEP) / perRow

  return linesOf(track).flatMap((line, i) => {
    const top = (WRITING.tops[i] ?? 0) / perRow

    return top + 1 <= bottom ? [{ line, left: (room * HELPER_WIDTH + WRITING.left) / perColumn, top, width: WRITING.width / perColumn }] : []
  })
}

const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}/u
/** A line in exactly so many columns of a terminal, in the middle of them, with `…` where it had to be cut. */
export const fitted = (line: string, columns: number): string[] => {
  const widthOf = (one: string): number => (WIDE.test(one) ? 2 : 1)
  const all = Array.from(line)
  const isCut = all.reduce((sum, one) => sum + widthOf(one), 0) > columns
  const kept: string[] = []
  let used = 0
  for (const one of all) {
    if (used + widthOf(one) > columns - (isCut ? 1 : 0)) break
    // The second column of a wide one is left empty.
    kept.push(one, ...(widthOf(one) === 2 ? [''] : []))
    used += widthOf(one)
  }
  if (isCut) {
    kept.push('…')
    used += 1
  }
  const before = Math.floor((columns - used) / 2)

  return [...Array<string>(before).fill(' '), ...kept, ...Array<string>(columns - used - before).fill(' ')]
}
/** The same writing in the characters of a terminal, over the rows the board is drawn in. With everyone `isOnRight` he is at the left edge. */
export const writeOn = (rows: Run[][], room: number, track: Track, isOnRight = false): Run[][] => {
  const from = (isOnRight ? 0 : room * HELPER_WIDTH) + marginFor(room, isOnRight) + WRITING.left
  const first = Math.ceil(from / ACROSS)
  const columns = Math.floor((from + WRITING.width) / ACROSS) - first
  const lines = linesOf(track)

  return rows.map((row, i) => {
    const line = lines[i]
    if (line === undefined) return row
    const cells = row.flatMap(({ text, ...colors }) => Array.from(text, one => ({ ...colors, text: one })))
    cells.splice(first, columns, ...fitted(line, columns).map(text => ({ text, color: INK, backgroundColor: PAPER })))

    return cells.reduce<Run[]>((runs, cell) => {
      const last = runs.at(-1)
      if (last !== undefined && last.color === cell.color && last.backgroundColor === cell.backgroundColor) last.text += cell.text
      else runs.push({ ...cell })
      return runs
    }, [])
  })
}
