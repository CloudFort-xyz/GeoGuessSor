import { CONTINENTS } from './continents'
import type { Beer, Game, Guess, Player, Point, Settings } from './types'

export const MAX_POINTS = 5000
/** What is left of a guess's points after unblurring the photo. */
export const PEEK_SHARE = 0.5
/** Many pins are town centres, so anything this close counts as spot on. */
export const PERFECT_KM = 15

export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLon = (b.lon - a.lon) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function pointsFor(km: number, decayKm: number): number {
  if (km <= PERFECT_KM) return MAX_POINTS
  return Math.round(MAX_POINTS * Math.exp(-(km - PERFECT_KM) / decayKm))
}

/** Scores against whichever accepted location is closest to the guess. */
export function scoreGuess(beer: Beer, point: Point | null, peeked = false): Guess {
  if (!point) return { point: null, km: null, points: 0, nearest: 0, peeked }
  let nearest = 0
  let km = Infinity
  beer.locations.forEach((location, i) => {
    const d = distanceKm(point, location)
    if (d < km) {
      km = d
      nearest = i
    }
  })
  const points = pointsFor(km, CONTINENTS[beer.continent].decayKm)
  return { point, km, points: Math.round(points * (peeked ? PEEK_SHARE : 1)), nearest, peeked }
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export const matching = (beers: Beer[], settings: Settings): Beer[] =>
  beers.filter(
    (b) =>
      settings.levels.includes(b.difficulty) &&
      settings.continents.includes(b.continent) &&
      (settings.show === 'names' || !!b.photo),
  )

/**
 * Random beers with as few repeats as possible. `seen` lists the beers already shown on
 * this device, latest first. Unseen beers go first, with the chosen continents taking turns
 * so a large pack doesn't crowd out a small one. Once those run out, the beers seen
 * longest ago come back.
 */
export function pickBeers(
  beers: Beer[],
  settings: Settings,
  seen: string[] = [],
  random: () => number = Math.random,
): string[] {
  const lastSeen = new Map(seen.map((id, i) => [id, i]))
  const pool = shuffle(matching(beers, settings), random)
  const unseen = pool.filter((b) => !lastSeen.has(b.id))
  const packs = shuffle(settings.continents, random).map((c) => unseen.filter((b) => b.continent === c))
  const picked: Beer[] = []
  for (let i = 0; picked.length < settings.rounds && packs.some((p) => i < p.length); i++) {
    for (const pack of packs) if (i < pack.length) picked.push(pack[i])
  }
  const again = pool
    .filter((b) => lastSeen.has(b.id))
    .sort((a, b) => lastSeen.get(b.id)! - lastSeen.get(a.id)!)
  // Shuffled again so the continents don't simply alternate.
  return shuffle([...picked, ...again].slice(0, settings.rounds), random).map((b) => b.id)
}

export function newGame(players: Player[], settings: Settings, beerIds: string[]): Game {
  return {
    version: 1,
    players,
    settings: { ...settings, rounds: beerIds.length },
    beerIds,
    round: 0,
    turn: 0,
    guesses: beerIds.map(() => players.map(() => null)),
    phase: players.length > 1 ? 'handover' : 'guess',
  }
}

/** The starting player moves on by one each round, so nobody always goes last. */
export function currentPlayer(game: Game): number {
  return (game.round + game.turn) % game.players.length
}

export function submitGuess(game: Game, guess: Guess): Game {
  if (game.phase !== 'guess') return game
  const player = currentPlayer(game)
  const guesses = game.guesses.map((row, r) =>
    r === game.round ? row.map((g, p) => (p === player ? guess : g)) : row,
  )
  const turn = game.turn + 1
  const done = turn >= game.players.length
  return { ...game, guesses, turn: done ? game.turn : turn, phase: done ? 'reveal' : 'handover', peeked: false }
}

export function nextRound(game: Game): Game {
  if (game.phase !== 'reveal') return game
  if (game.round + 1 >= game.beerIds.length) return { ...game, phase: 'final' }
  return {
    ...game,
    round: game.round + 1,
    turn: 0,
    phase: game.players.length > 1 ? 'handover' : 'guess',
  }
}

export function totals(game: Game): number[] {
  return game.players.map((_, p) =>
    game.guesses.reduce((sum, row) => sum + (row[p]?.points ?? 0), 0),
  )
}

export interface Standing {
  player: number
  points: number
  /** 1-based; players on equal points share a place */
  place: number
}

export function standings(game: Game): Standing[] {
  const points = totals(game)
  return points
    .map((p, player) => ({ player, points: p, place: 1 + points.filter((q) => q > p).length }))
    .sort((a, b) => b.points - a.points)
}
