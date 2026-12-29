import { describe, expect, it } from 'vitest'
import { beers } from '../src/beers'
import {
  currentPlayer,
  distanceKm,
  MAX_POINTS,
  newGame,
  nextRound,
  pickBeers,
  pointsFor,
  scoreGuess,
  standings,
  submitGuess,
  totals,
} from '../src/game'
import type { Beer, Guess, Settings } from '../src/types'

const settings: Settings = { rounds: 3, timer: 0, levels: ['easy', 'medium', 'hard'], labels: true }
const guess = (points: number): Guess => ({ point: { lat: 50, lon: 10 }, km: 1, points, nearest: 0 })
const players = ['A', 'B', 'C'].map((name) => ({ name, colour: '#000' }))

describe('scoring', () => {
  it('measures distance', () => {
    // Budapest to Vienna is about 215 km
    expect(distanceKm({ lat: 47.498, lon: 19.04 }, { lat: 48.208, lon: 16.372 })).toBeCloseTo(214, -1)
  })
  it('gives full points nearby and fewer further away', () => {
    expect(pointsFor(0)).toBe(MAX_POINTS)
    expect(pointsFor(15)).toBe(MAX_POINTS)
    expect(pointsFor(300)).toBeGreaterThan(pointsFor(600))
    expect(pointsFor(5000)).toBeLessThan(5)
  })
  it('uses the closest accepted location', () => {
    const beer = {
      locations: [
        { lat: 55.676, lon: 12.566, town: 'Copenhagen' },
        { lat: 55.566, lon: 9.753, town: 'Fredericia' },
      ],
    } as Beer
    expect(scoreGuess(beer, { lat: 55.56, lon: 9.75 })).toMatchObject({ nearest: 1, points: MAX_POINTS })
    expect(scoreGuess(beer, { lat: 55.67, lon: 12.56 })).toMatchObject({ nearest: 0, points: MAX_POINTS })
  })
  it('gives nothing without a pin', () => {
    expect(scoreGuess(beers[0], null)).toMatchObject({ points: 0, km: null })
  })
})

describe('picking beers', () => {
  it('respects the level and avoids recent beers', () => {
    const easy = beers.filter((b) => b.difficulty === 'easy')
    const recent = easy.slice(3).map((b) => b.id)
    const ids = pickBeers(beers, { ...settings, levels: ['easy'] }, recent)
    expect(ids.sort()).toEqual(easy.slice(0, 3).map((b) => b.id).sort())
  })
})

describe('hot seat', () => {
  it('lets everyone guess once per round and rotates who starts', () => {
    let game = newGame(players, settings, ['x', 'y'])
    const order: number[] = []
    for (let r = 0; r < 2; r++) {
      for (let t = 0; t < 3; t++) {
        expect(game.phase).toBe('handover')
        game = { ...game, phase: 'guess' }
        order.push(currentPlayer(game))
        game = submitGuess(game, guess((currentPlayer(game) + 1) * 100))
      }
      expect(game.phase).toBe('reveal')
      game = nextRound(game)
    }
    expect(order).toEqual([0, 1, 2, 1, 2, 0])
    expect(game.phase).toBe('final')
    expect(totals(game)).toEqual([200, 400, 600])
  })
  it('shares a place on equal points', () => {
    const game = newGame(players, settings, ['x'])
    game.guesses = [[guess(10), guess(50), guess(50)]]
    expect(standings(game).map((s) => [s.player, s.place])).toEqual([[1, 1], [2, 1], [0, 3]])
  })
  it('ignores a second submit', () => {
    const game = submitGuess({ ...newGame(players.slice(0, 1), settings, ['x']) }, guess(5))
    expect(game.phase).toBe('reveal')
    expect(submitGuess(game, guess(9))).toBe(game)
  })
})

describe('beer data', () => {
  it('has unique ids and usable records', () => {
    expect(new Set(beers.map((b) => b.id)).size).toBe(beers.length)
    for (const b of beers) {
      expect(b.id).toMatch(/^[a-z0-9-]+$/)
      expect(['easy', 'medium', 'hard']).toContain(b.difficulty)
      expect(b.locations.length, b.name).toBeGreaterThan(0)
      for (const l of b.locations) {
        expect(l.lat, b.name).toSatisfy((v: number) => v > 27 && v < 72)
        expect(l.lon, b.name).toSatisfy((v: number) => v > -32 && v < 60)
        expect(l.town, b.name).toBeTruthy()
      }
      if (b.photo) for (const k of ['file', 'credit', 'licence', 'source'] as const) expect(b.photo[k], b.name).toBeTruthy()
    }
  })
})
