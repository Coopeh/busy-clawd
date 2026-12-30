import type { EngineInterface } from 'claude-code'
import { expect, mock } from 'claude-code/testing'

import type { Act, Doing, Track } from '../types'
import { cells, columnsFor } from './cells'
import { IDLE, IDLES } from './idles'
import { CHAIR, JAMS } from './jams'
import { begin, betweenOf, dropOf, hear, idleOf, move, tick, timeOf } from './motion'
import type { Live } from './motion'
import { isJam, listenForMusic, nowPlaying, nowPlayingPath, saidIn, SILENCE } from './music'
import type { Heard } from './music'
import { test } from './patient'
import { CLAY, GRAY, INK, paint, PAPER, PER_COLUMN, PER_ROW, STEP } from './pixels'
import { tickNone, tickOnly, tick as flip } from './repertoire'
import type { Chosen } from './repertoire'
import { frame, HEIGHT, HELPER_WIDTH, WIDTH } from './scenes'
import type { Part } from './scenes'
import { fitted, SIGN, signOf, writeOn, writingAt } from './sign'

// What he does while music plays on the computer, and how he hears of it.

const A: Track = { id: 'spotify:track:a', title: 'Alpha', artist: 'Ann' }
const B: Track = { id: 'spotify:track:b', title: 'Beta', artist: 'Bob' }
const doing = (music?: Doing['music'], act: Act = 'idle', helpers: number[] = []): Doing => ({ act, task: 'reply', computer: 1, helpers, born: 9, ...(music !== undefined && { music }) })

/** Plays him with somebody looking, or not, a frame at a time. */
const film = (start: Doing, chosen: Chosen = {}) => {
  const live = begin(start, undefined, undefined, undefined, chosen)
  let i = 0
  const play = (frames: number, see?: (live: Live) => void, isWatched = true): void => {
    for (const end = i + frames; i < end; i++) {
      if (i % 3 === 0) tick(live, isWatched, 0)
      move(live, 0, false)
      see?.(live)
    }
  }
  return { live, play }
}
const nameOf = (live: Live): string => (live.idle === undefined ? '' : live.idle.sign !== undefined ? 'sign' : (IDLES[live.idle.which]?.id ?? ''))
/** Everything he does one after the other, a sign among them. */
const turns = ({ live, play }: ReturnType<typeof film>, frames: number): string[] => {
  const did: string[] = []
  play(frames, () => {
    const name = nameOf(live)
    if (name !== '' && name !== did.at(-1)) did.push(name)
  })
  return did
}
const signs = (one: ReturnType<typeof film>, frames: number): string[] => {
  const titles: string[] = []
  one.play(frames, live => {
    const title = signOf(live)?.title
    if (title !== undefined && title !== titles.at(-1)) titles.push(title)
  })
  return titles
}
const file = (more: object): string => `${JSON.stringify({ playing: true, observed: 100_000, ...more })}\n`

test('something plays only if the file says so and is fresh, and a track that makes no sense is none', () => {
  const at = (text: string, now = 100_000): Heard => nowPlaying(saidIn(text), now)
  expect(at(file({ track: A }))).toEqual({ playing: true, track: A })
  expect(at(file({ track: null }))).toEqual({ playing: true })
  expect(at(file({}))).toEqual({ playing: true })
  expect(at(file({ track: { id: 1, title: 'x', artist: 'y' } }))).toEqual({ playing: true })
  expect(at(file({}), 160_000)).toEqual({ playing: true })
  expect(at(file({}), 160_001)).toEqual(SILENCE)
  expect(at(file({ playing: false }))).toEqual(SILENCE)
  for (const garbage of ['', '{"playing":tr', 'null', '[]', '{"playing":"yes","observed":1}', '{"playing":true,"observed":"now"}']) expect([garbage, saidIn(garbage)]).toEqual([garbage, undefined])
})

test('a title is cut short, and nothing in it can steer a terminal', () => {
  const { track } = nowPlaying(saidIn(file({ track: { ...A, title: `\u001b[2J${'x'.repeat(200)}` } })), 100_000)
  expect([track?.title.length, track?.title.includes('\u001b')]).toEqual([60, false])
})

test('he looks every five seconds, a torn read changes nothing, and no file or an old one ends the music', async () => {
  let text: string | undefined = file({ track: A })
  let now = 100_000
  let next: (() => void) | undefined
  const paths: string[] = []
  const heard: Heard[] = []
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 20; i++) await Promise.resolve()
  }
  const $ = {
    env: { get: async () => '/home/me' },
    fs: {
      read: async (path: string) => {
        paths.push(path)
        if (text === undefined) throw new Error('missing')
        return text
      },
    },
    clock: {
      now: async () => now,
      after: (ms: number, run: () => void) => {
        expect(ms).toBe(5000)
        next = run
        return { cancel: () => undefined }
      },
    },
  } as unknown as EngineInterface
  const look = async (is: string | undefined, later = 5000): Promise<void> => {
    text = is
    now += later
    next?.()
    await settle()
  }
  await listenForMusic($, one => heard.push(one))
  expect(paths).toEqual([nowPlayingPath('/home/me')])
  await look('')
  await look('{"playing": tr')
  await look(file({ track: A, observed: now }))
  expect(heard).toEqual([{ playing: true, track: A }])
  // The last that made sense still gets too old.
  await look('', 70_000)
  expect(heard.at(-1)).toEqual(SILENCE)
  await look(file({ observed: now }))
  await look(undefined)
  expect(heard).toEqual([{ playing: true, track: A }, SILENCE, { playing: true }, SILENCE])
})

test('what is playing reaches him from the file, and is written on his sign', async ($, on) => {
  const clock = mock.clock(on, { now: 100_000 })
  mock.env(on, { HOME: '/home/me' })
  on('fs.read', () => ({ value: file({ track: A }) }))
  on('agent.list', () => ({ value: [] }))
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.advance(5000)
  const ui = await $.ui.mount({ plugin: 'busy-clawd', component: 'BesidePrompt', requestId: 'site:beside-prompt', props: { maxColumns: 12, floatRows: 14, floatColumns: 150, isWorking: false, view: {} }, surface: 'desktop' })
  expect((await ui.find({ type: 'Client' }))?.props).toMatchObject({ props: { music: { track: A } } })
  // He has yet to turn up, and then gets his headphones on.
  let written: string[] = []
  for (let i = 0; i < 100 && written.length === 0; i++) {
    await ui.advance(200)
    written = (await ui.findAll({ type: 'Text', in: 'clawd-0' })).map(({ text }) => text)
  }
  expect(written).toEqual(['Alpha', 'Ann'])
  await ui.unmount()
})

test('without music he never does any of what he does to it', () => {
  const { live, play } = film(doing())
  let done = 0
  play(60_000, () => {
    // Nobody needs to see him wait, or sleep.
    live.since = Math.min(live.since, 100)
    if (live.idle === undefined) live.untilIdle = Math.min(live.untilIdle, 1)
    else {
      done += 1
      expect(isJam(IDLES[live.idle.which])).toBe(false)
    }
  })
  expect(done > 1000).toBe(true)
})

test('music has him at it at once, one thing after another with no gap and never the same twice running', () => {
  const { live, play } = film(doing({}))
  const did: string[] = []
  let was: Live['idle']
  let gaps = 0
  play(20_000, () => {
    if (live.idle === undefined) gaps += 1
    else if (live.idle.which !== was?.which) did.push(nameOf(live))
    was = live.idle
  })
  // Before his first tick.
  expect(gaps).toBe(0)
  expect([...new Set(did)].sort()).toEqual(JAMS.map(({ id }) => id).sort())
  did.slice(1).forEach((id, i) => expect(id === did[i]).toBe(false))
})

test('with two ticked they take turns, with one it comes again, and with none he idles as ever', () => {
  const dj = IDLES.find(({ id }) => id === 'dj') as (typeof IDLES)[number]
  const bang = IDLES.find(({ id }) => id === 'headbang') as (typeof IDLES)[number]
  const two = turns(film(doing({}), flip(IDLE, bang, tickOnly(IDLE, dj, {}))), 3000)
  expect(two.length > 3 && two.every((id, i) => ['dj', 'headbang'].includes(id) && id !== two[i - 1])).toBe(true)
  expect(turns(film(doing({}), tickOnly(IDLE, dj, {})), 2000)).toEqual(['dj'])
  const without = JAMS.reduce((chosen, one) => flip(IDLE, one, chosen), {} as Chosen)
  const plain = film(doing({}), without)
  plain.live.untilIdle = 1
  const did = turns(plain, 300)
  expect(did.length > 0 && did.every(id => !JAMS.some(one => one.id === id))).toBe(true)
  expect(turns(film(doing({}), tickNone(IDLE, {})), 600)).toEqual([])
})

test('he does not fall asleep while it plays, and has his quiet minutes once it stops', () => {
  const { live, play } = film(doing({}))
  play(4000 * 3)
  expect(live.scene).toBe('idle')
  hear(live, doing())
  play(2900 * 3)
  expect(live.scene).toBe('idle')
  play(400 * 3)
  expect(live.scene).toBe('sleep')
})

test('music wakes him, but not from the sleep of one who is out of usage', () => {
  const { live, play } = film(doing())
  play(3100 * 3)
  expect(live.scene).toBe('sleep')
  hear(live, doing({ track: A }))
  expect(signs({ live, play }, 600)).toEqual(['Alpha'])
  expect([live.scene, isJam(IDLES[live.idle?.which ?? -1])]).toEqual(['idle', true])
  const spent = film({ ...doing(undefined, 'spent'), spent: { how: 'nightcap', isAtDesk: false, from: 0 } })
  spent.play(3100 * 3)
  expect([spent.live.scene, spent.live.cap > 0]).toEqual(['sleep', true])
  hear(spent.live, { ...spent.live.doing, music: { track: A } })
  spent.play(300)
  expect([spent.live.scene, spent.live.idle]).toEqual(['sleep', undefined])
})

test('with anyone working for him there is no music for him, and no sign', () => {
  const one = film(doing({ track: A }, 'idle', [0]))
  one.live.untilIdle = 1e9
  expect([turns(one, 600), signs(one, 600)]).toEqual([[], []])
  hear(one.live, doing({ track: B }, 'idle', [0]))
  expect(signs(one, 300)).toEqual([])
})

test('a new track has him hold up its sign for a few seconds, and then go back to the music', () => {
  const one = film(doing({ track: A }))
  expect(signs(one, 300)).toEqual(['Alpha'])
  let up = 0
  hear(one.live, doing({ track: B }))
  one.play(600, live => (up += signOf(live) === undefined ? 0 : 1))
  // A little over four seconds all the way up, at thirty frames a second.
  expect(up > 100 && up <= SIGN.lasts * 3).toBe(true)
  expect([nameOf(one.live) !== 'sign', isJam(IDLES[one.live.idle?.which ?? -1])]).toEqual([true, true])
})

test('the sign comes again when the music does after a pause, but not for the same track still playing', () => {
  const one = film(doing({ track: A }))
  expect(signs(one, 600)).toEqual(['Alpha'])
  hear(one.live, doing({ track: { ...A } }))
  expect(signs(one, 600)).toEqual([])
  hear(one.live, doing())
  one.play(600)
  hear(one.live, doing({ track: A }))
  expect(signs(one, 600)).toEqual(['Alpha'])
})

test('with no track he still goes to the music, and holds up the sign once there is one', () => {
  const one = film(doing({}))
  expect(signs(one, 600)).toEqual([])
  expect(isJam(IDLES[one.live.idle?.which ?? -1])).toBe(true)
  hear(one.live, doing({ track: A }))
  expect(signs(one, 600)).toEqual(['Alpha'])
})

/** Plays him with nobody looking, and answers with the signs he holds up then. */
const unwatched = (one: ReturnType<typeof film>, frames: number): number => {
  let up = 0
  one.play(frames, live => (up += live.idle?.sign === undefined ? 0 : 1), false)
  return up
}

test('a track that changes while nobody looks has its sign once somebody does, and only once', () => {
  for (const before of [doing(), doing({ track: B })]) {
    const one = film(before)
    signs(one, 600)
    hear(one.live, doing({ track: A }))
    expect(unwatched(one, 900)).toBe(0)
    expect(signs(one, 900)).toEqual(['Alpha'])
    unwatched(one, 90)
    hear(one.live, doing({ track: A }))
    expect(signs(one, 900)).toEqual([])
  }
})

test('of two that change while nobody looks only the newer has a sign, and none once the music has stopped', () => {
  const two = film(doing())
  unwatched(two, 30)
  hear(two.live, doing({ track: A }))
  unwatched(two, 30)
  hear(two.live, doing({ track: B }))
  unwatched(two, 30)
  expect(signs(two, 900)).toEqual(['Beta'])
  for (const after of [doing(), doing({})]) {
    const stopped = film(doing())
    unwatched(stopped, 30)
    hear(stopped.live, doing({ track: A }))
    unwatched(stopped, 30)
    hear(stopped.live, after)
    expect(signs(stopped, 900)).toEqual([])
    // Nor is it still waiting when the music is back with no track to tell of.
    hear(stopped.live, doing({}))
    expect(signs(stopped, 900)).toEqual([])
  }
})

test('while nobody looks he finishes what he is at and starts no other, until somebody does', () => {
  const one = film(doing({}))
  one.play(30)
  const was = one.live.idle?.which
  const did = new Set<number>()
  one.play(900, live => live.idle !== undefined && did.add(live.idle.which), false)
  expect([[...did], one.live.idle, one.live.scene]).toEqual([[was], undefined, 'idle'])
  one.play(3)
  expect(isJam(IDLES[one.live.idle?.which ?? -1])).toBe(true)
})

test('a track that changes while he works waits until he stands about again', () => {
  const busy = film(doing(undefined, 'command'))
  hear(busy.live, doing({ track: A }, 'command'))
  expect(signs(busy, 300)).toEqual([])
  hear(busy.live, doing({ track: A }))
  expect(signs(busy, 900)).toEqual(['Alpha'])
})

test('in a terminal each is its own: he steps aside, has a deck, sits in his chair or nods a whole character', () => {
  const at = (id: string, t: number): Part[] => {
    Object.assign(paint, { isCoarse: true, isCoarsest: true })
    try {
      return frame('idle', 0, 0, undefined, undefined, 0, { which: IDLES.findIndex(one => one.id === id), t, into: 1, free: 0 })
    } finally {
      Object.assign(paint, { isCoarse: false, isCoarsest: false })
    }
  }
  /** Every frame while he is fully at it. */
  const all = (id: string): Part[][] => Array.from({ length: 50 }, (_, i) => at(id, 20 + i))
  const his = (parts: Part[]): Part[] => parts.filter(([, , , , color]) => color === CLAY)
  const lefts = new Set(all('dance').map(parts => Math.min(...his(parts).map(([x]) => x))))
  const tops = all('headbang').map(parts => Math.min(...his(parts).map(([, y]) => y)))
  expect([
    lefts.size > 1,
    all('dj').every(parts => parts.some(([, , , , color]) => color === GRAY)),
    all('audiophile').every(parts => parts.some(([, , , , color]) => color === CHAIR)),
    Math.max(...tops) - Math.min(...tops) >= 2 * STEP,
    new Set(JAMS.map(({ id }) => JSON.stringify(all(id)))).size,
  ]).toEqual([true, true, true, true, JAMS.length])
  // Sat back with his eyes shut, each is as wide as the other in the characters of a terminal.
  for (const style of ['blocks', 'quarters'] as const) {
    Object.assign(paint, { isCoarse: true, isCoarsest: style === 'quarters' })
    const rows = cells(frame('idle', 0, 0, undefined, undefined, 0, { which: IDLES.findIndex(one => one.id === 'audiophile'), t: 20, into: 1, free: 0 }), 0, style)
    Object.assign(paint, { isCoarse: false, isCoarsest: false })
    const inked = rows.map(row => {
      let column = 0
      return row.flatMap(({ text, color, backgroundColor }) => [...text].flatMap(() => ((column += 1), color === INK || backgroundColor === INK ? [column - 1] : [])))
    })
    const eyes = inked.find(columns => columns.length > 0) ?? []
    const gap = eyes.findIndex((column, i) => i > 0 && column - (eyes[i - 1] ?? 0) > 1)
    expect([style, gap > 0 && gap === eyes.length - gap]).toEqual([style, true])
  }
})

test('he has headphones on for all of it, and it starts and ends just standing there', () => {
  const standing = JSON.stringify(frame('idle', 0, 0))
  const band = (parts: readonly Part[]): boolean => parts.some(([, , w, h, color]) => w === 24 && h === 2 && color === GRAY)
  JAMS.forEach(jam => {
    const which = IDLES.indexOf(jam)
    const at = (t: number): Part[] => frame('idle', 0, 0, undefined, undefined, 0, { which, t })
    for (let t = 6; t <= jam.lasts - 6; t++) expect([jam.id, t, band(at(t))]).toEqual([jam.id, t, true])
    expect([jam.id, JSON.stringify(at(0)), JSON.stringify(at(jam.lasts))]).toEqual([jam.id, standing, standing])
    // One can follow another from just inside either end.
    expect([jam.id, JSON.stringify(at(6))]).toEqual([jam.id, JSON.stringify(at(jam.lasts - 6))])
  })
  expect(new Set(JAMS.map(({ lasts }) => lasts)).size).toBe(1)
})

test('the sign stays inside his space, and its writing fits it', () => {
  const sign = { which: IDLES.indexOf(JAMS[0] as (typeof IDLES)[number]), sign: A }
  for (let t = 0; t <= SIGN.lasts * 3; t++) {
    const parts = frame('idle', 0, 0, undefined, undefined, 0, { ...sign, t: t / 3 })
    expect([t, parts.length < 60, parts.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + h <= HEIGHT)]).toEqual([t, true, true])
  }
  expect(fitted('abc', 7).join('')).toBe('  abc  ')
  expect(fitted('abcdefgh', 5).join('')).toBe('abcd…')
  expect(fitted('漢字漢字', 5).join('')).toBe('漢字…')
  for (const room of [0, 1]) {
    const columns = columnsFor(room)
    const rows = Array.from({ length: 4 }, () => [{ text: ' '.repeat(columns) }])
    const written = writeOn(rows, room, { ...A, title: 'x'.repeat(60) }).map(row => row.map(({ text }) => text).join(''))
    expect(written.map(line => line.length)).toEqual(Array(4).fill(columns))
    expect([written[0]?.includes('x…'), written[1]?.includes('Ann'), written[2]?.trim()]).toEqual([true, true, ''])
    expect(written[0]?.indexOf('x') ?? 0).toBeGreaterThanOrEqual(Math.floor((room * HELPER_WIDTH) / 4))
  }
  // With everyone to his right he is at the left edge, and so is his board.
  for (const room of [1, 2]) {
    const columns = columnsFor(room)
    const rows = Array.from({ length: 4 }, () => [{ text: ' '.repeat(columns) }])
    const [first = ''] = writeOn(rows, room, A, true).map(row => row.map(({ text }) => text).join(''))
    expect([room, first.indexOf('Alpha') > 0, first.indexOf('Alpha') + 'Alpha'.length <= WIDTH / 4]).toEqual([room, true, true])
  }
})

test('at every size the writing in the app is on the board, a line apart, and a line with no room left is left off', () => {
  const parts = frame('idle', 0, 0, undefined, undefined, 0, { which: IDLES.indexOf(JAMS[0] as (typeof IDLES)[number]), sign: A, t: SIGN.lasts / 2 })
  const [x = 0, y = 0, w = 0, h = 0] = parts.find(([, , , , color]) => color === PAPER) ?? []
  const on = [0.75, 1, 1.25, 1.5].map(size => {
    const [perColumn, perRow] = [PER_COLUMN / size, PER_ROW / size]
    const lines = writingAt(A, 0, size)
    const isOnBoard = lines.every(({ left, top, width }) => left >= x / perColumn && left + width <= (x + w) / perColumn && top + 1 <= (y + h) / perRow + 0.001)
    const isApart = lines.every((line, i) => i === 0 || line.top >= (lines[i - 1]?.top ?? 0) + 1)

    return [size, lines.map(({ line }) => line), isOnBoard, isApart]
  })
  expect(on).toEqual([
    [0.75, ['Alpha'], true, true],
    [1, ['Alpha', 'Ann'], true, true],
    [1.25, ['Alpha', 'Ann'], true, true],
    [1.5, ['Alpha', 'Ann'], true, true],
  ])
})
