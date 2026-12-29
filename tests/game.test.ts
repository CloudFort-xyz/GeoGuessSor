import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { beers } from '../src/beers'
import { CONTINENTS } from '../src/continents'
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

const settings: Settings = { rounds: 3, timer: 0, levels: ['easy', 'medium', 'hard'], continents: ['europe'], show: 'names', labels: true }
const guess = (points: number): Guess => ({ point: { lat: 50, lon: 10 }, km: 1, points, nearest: 0 })
const players = ['A', 'B', 'C'].map((name) => ({ name, colour: '#000' }))

describe('scoring', () => {
  it('measures distance', () => {
    // Budapest to Vienna is about 215 km
    expect(distanceKm({ lat: 47.498, lon: 19.04 }, { lat: 48.208, lon: 16.372 })).toBeCloseTo(214, -1)
  })
  it('gives full points nearby and fewer further away', () => {
    expect(pointsFor(0, 600)).toBe(MAX_POINTS)
    expect(pointsFor(15, 600)).toBe(MAX_POINTS)
    expect(pointsFor(300, 600)).toBeGreaterThan(pointsFor(600, 600))
    expect(pointsFor(5000, 600)).toBeLessThan(5)
  })
  it('uses the closest accepted location', () => {
    const beer = {
      continent: 'europe',
      locations: [
        { lat: 55.676, lon: 12.566, town: 'Copenhagen' },
        { lat: 55.566, lon: 9.753, town: 'Fredericia' },
      ],
    } as Beer
    expect(scoreGuess(beer, { lat: 55.56, lon: 9.75 })).toMatchObject({ nearest: 1, points: MAX_POINTS })
    expect(scoreGuess(beer, { lat: 55.67, lon: 12.56 })).toMatchObject({ nearest: 0, points: MAX_POINTS })
  })
  it('halves the points after unblurring', () => {
    const [beer] = beers
    expect(scoreGuess(beer, beer.locations[0], true)).toMatchObject({ points: MAX_POINTS / 2, peeked: true })
  })
  it('gives nothing without a pin', () => {
    expect(scoreGuess(beers[0], null)).toMatchObject({ points: 0, km: null })
  })
})

describe('picking beers', () => {
  it('respects the level and avoids recent beers', () => {
    const easy = beers.filter((b) => b.difficulty === 'easy' && b.continent === 'europe')
    const recent = easy.slice(3).map((b) => b.id)
    const ids = pickBeers(beers, { ...settings, levels: ['easy'] }, recent)
    expect(ids.sort()).toEqual(easy.slice(0, 3).map((b) => b.id).sort())
  })
})

describe('repeats', () => {
  it('shows every beer once before any comes back, then the oldest first', () => {
    const all = { ...settings, rounds: 10, continents: ['europe', 'north-america'] as Settings['continents'] }
    let seen: string[] = []
    const play = () => {
      const ids = pickBeers(beers, all, seen)
      for (const id of ids) seen = [id, ...seen.filter((s) => s !== id)]
      return ids
    }
    const games = Math.floor(beers.length / 10)
    const shown = Array.from({ length: games }, play).flat()
    expect(new Set(shown).size).toBe(games * 10)
    const left = beers.map((b) => b.id).filter((id) => !shown.includes(id))
    const next = play()
    expect(next).toEqual(expect.arrayContaining(left))
    const repeats = next.filter((id) => !left.includes(id)).sort()
    expect(repeats).toEqual(shown.slice(0, 10 - left.length).sort())
  })
})

describe('continents', () => {
  const beer = (id: string, continent: Beer['continent']) => ({ ...beers[0], id, continent })
  const mixed = [
    ...Array.from({ length: 40 }, (_, i) => beer(`e${i}`, 'europe')),
    ...Array.from({ length: 6 }, (_, i) => beer(`n${i}`, 'north-america')),
  ]
  const pick = (continents: Settings['continents'], rounds = 10) =>
    pickBeers(mixed, { ...settings, rounds, continents })
  it('only uses the chosen continents', () => {
    expect(pick(['north-america']).every((id) => id.startsWith('n'))).toBe(true)
    expect(pick(['europe']).every((id) => id.startsWith('e'))).toBe(true)
  })
  it('gives each chosen continent an equal share, then fills up', () => {
    const ids = pick(['europe', 'north-america'])
    expect(ids.filter((id) => id.startsWith('n'))).toHaveLength(5)
    expect(new Set(pick(['europe', 'north-america'], 20)).size).toBe(20)
  })
  it('leaves out beers without a photo in photo games', () => {
    const ids = pickBeers(beers, { ...settings, rounds: 500, show: 'photos' })
    expect(ids).toHaveLength(beers.filter((b) => b.photo && b.continent === 'europe').length)
  })
  it('forgives bigger misses on the bigger continent', () => {
    expect(pointsFor(500, CONTINENTS['north-america'].decayKm)).toBeGreaterThan(pointsFor(500, CONTINENTS.europe.decayKm))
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
  it('blurs the photo again for the next player', () => {
    const game = { ...newGame(players, settings, ['x']), phase: 'guess' as const, peeked: true }
    expect(submitGuess(game, guess(5)).peeked).toBe(false)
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
      expect(Object.keys(CONTINENTS), b.name).toContain(b.continent)
      expect(['easy', 'medium', 'hard']).toContain(b.difficulty)
      expect(b.locations.length, b.name).toBeGreaterThan(0)
      for (const l of b.locations) {
        const [south, north, west, east] = b.continent === 'europe' ? [27, 72, -32, 60] : [7, 72, -170, -50]
        expect(l.lat, b.name).toSatisfy((v: number) => v > south && v < north)
        expect(l.lon, b.name).toSatisfy((v: number) => v > west && v < east)
        expect(l.town, b.name).toBeTruthy()
      }
      if (b.photo) {
        // Cached photos are never fetched again, so the name has to change with the content.
        const hash = createHash('sha256').update(readFileSync(`public/photos/${b.photo.file}`)).digest('hex')
        expect(b.photo.file, b.name).toBe(`${b.id}-${hash.slice(0, 8)}.jpg`)
      }
      if (b.photo) for (const k of ['file', 'credit', 'licence', 'source'] as const) expect(b.photo[k], b.name).toBeTruthy()
    }
  })
})
