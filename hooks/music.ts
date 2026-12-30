import type { EngineInterface } from 'claude-code'

import type { Doing, Track } from '../types'
import { IDLE, IDLES } from './idles'
import type { Pastime } from './idles'
import { JAMS, MUSIC_EDGE, MUSIC_RAMP } from './jams'
import type { Live } from './motion'
import { isTicked, pickPlace } from './repertoire'
import type { Chosen } from './repertoire'
import { SIGN } from './sign'

// The music that plays on this computer, which the Herdr app's spotify-mini mod tells of in a small file of its own, and
// what he does to it.

/** Whether it is one of those he only does to music. */
export const isJam = (one: Pastime | undefined): boolean => one !== undefined && JAMS.includes(one)
/** The place among the idles of the next he does to music: a ticked one, and not the one before if there is another. */
export const jamAfter = (chosen: Chosen, last = -1): number | undefined => pickPlace(IDLE, chosen, IDLES[last]?.id, isJam)
/**
 * Whether he is to be at it just now: something is playing, one of them is ticked, and it is only him. With anyone working for
 * him, or still on the way out, it is as if there were no music.
 */
export const dances = ({ doing, chosen, helpers }: { doing: Doing; chosen: Chosen; helpers: readonly unknown[] }): boolean =>
  doing.music !== undefined && doing.helpers.length === 0 && helpers.length === 0 && JAMS.some(one => isTicked(IDLE, one, chosen))
/** The track he has yet to hear of: it has changed, or there was no music until now. */
export const newTrack = (was: Doing | undefined, is: Doing): Track | undefined => {
  const { track } = is.music ?? {}
  return track !== undefined && track.id !== was?.music?.track?.id ? track : undefined
}
/**
 * One tenth of a second of what he does to music, once its time has moved on: one after another while it plays, with a sign
 * held up for each new track, and none follows while nobody is looking. Answers whether it goes on, or else it may end like any idle. Each change is a new one, so that
 * whoever waits for it to come to rest hears that it won't.
 */
export const keepDancing = (live: Live, isDancing: boolean, isWatched: boolean): boolean => {
  const { idle } = live
  // A sign is only held up for somebody to see.
  const news = isWatched ? live.tune : undefined
  if (idle === undefined) return false
  const lasts = IDLES[idle.which]?.lasts ?? 0
  const turn = (which: number, t: number, sign?: Track): true => {
    live.idle = { which, t, free: 0, ...(sign !== undefined && { sign }) }
    return true
  }
  // The music has stopped, so he winds down.
  if (!isDancing) return idle.sign !== undefined && turn(idle.which, lasts - MUSIC_EDGE)
  const isDone = idle.sign !== undefined ? idle.t >= SIGN.lasts : idle.t >= lasts - MUSIC_EDGE
  if (news !== undefined && (idle.sign !== undefined || isDone)) {
    delete live.tune
    return turn(idle.which, 0, news)
  }
  if (isDone) {
    // Nobody is looking, so this was the last: he finishes it like any idle. A sign has less of it left to play, so it goes first.
    if (!isWatched) return idle.sign !== undefined && turn(idle.which, lasts - MUSIC_EDGE)
    const which = jamAfter(live.chosen, idle.which)
    return which !== undefined && turn(which, MUSIC_EDGE)
  }
  // A sign to show, so he finishes early: from here if he is on his way, and from as far from the end if he has only begun.
  if (news !== undefined && idle.t >= MUSIC_EDGE && idle.t < lasts - MUSIC_EDGE - MUSIC_RAMP) turn(idle.which, Math.max(lasts - idle.t, lasts - MUSIC_EDGE - MUSIC_RAMP))

  return true
}

export const nowPlayingPath = (home: string): string => `${home}/.config/herdr-app/data/spotify-mini/now-playing.json`
/** It is written every twenty seconds or so while the app runs, so one that is older than this is from before it quit. */
const STALE = 60_000
const LOOKS_EVERY = 5_000

/** A title or an artist longer than this is cut short. */
const MOST_CHARACTERS = 60
/** On one line, with nothing in it that could steer a terminal. */
const clean = (value: unknown): string | undefined =>
  typeof value === 'string' ? Array.from(value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim()).slice(0, MOST_CHARACTERS).join('') : undefined
const trackFrom = (said: unknown): Track | undefined => {
  const of = Object(said) as { [key: string]: unknown }
  const [title, artist] = [clean(of.title), clean(of.artist)]

  return typeof of.id === 'string' && of.id !== '' && title && artist !== undefined ? { id: of.id, title, artist } : undefined
}

export type Heard = { playing: boolean; track?: Track }
export const SILENCE: Heard = { playing: false }
/** What the file says, and when that was seen. */
export type Said = Heard & { observed: number }
/**
 * Reads what the file says. A track that makes no sense is no track. Anything else that does is no news at all: the file is
 * written over in place, so a look may find it empty or half written.
 */
export const saidIn = (text: string): Said | undefined => {
  let said: unknown
  try {
    said = JSON.parse(text)
  } catch {
    return undefined
  }
  const { playing, observed, track: told } = Object(said) as { [key: string]: unknown }
  if (typeof playing !== 'boolean' || typeof observed !== 'number' || !Number.isFinite(observed)) return undefined
  const track = trackFrom(told)

  return { playing, observed, ...(track !== undefined && { track }) }
}
/** What plays, going by the last that made sense: nothing once that is too old. */
export const nowPlaying = (said: Said | undefined, now: number): Heard => {
  if (said === undefined || !said.playing || now - said.observed > STALE) return SILENCE
  const { track } = said

  return { playing: true, ...(track !== undefined && { track }) }
}

/**
 * Looks at the file now and every few seconds from then on, and tells when what plays changes. Where there is no home folder
 * to find it in, it never looks. With no file there is no music.
 */
export async function listenForMusic($: EngineInterface, onChange: (heard: Heard) => void): Promise<void> {
  const home = await $.env.get('HOME').catch(() => undefined)
  if (!home) return
  const path = nowPlayingPath(home)
  let last: Said | undefined
  let was = JSON.stringify(SILENCE)
  const look = async (): Promise<void> => {
    try {
      const text = await $.fs.read(path).catch(() => undefined)
      last = text === undefined ? undefined : (saidIn(text) ?? last)
      const heard = nowPlaying(last, await $.clock.now())
      if (JSON.stringify(heard) !== was) {
        was = JSON.stringify(heard)
        onChange(heard)
      }
      $.clock.after(LOOKS_EVERY, () => void look())
    } catch {
      // The engine is gone, and there is nobody left to tell.
    }
  }
  await look()
}
