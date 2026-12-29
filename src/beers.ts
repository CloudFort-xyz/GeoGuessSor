import data from '../data/beers.json'
import { CONTINENTS } from './continents'
import type { Beer, Continent } from './types'

export const beers = data as Beer[]
/** Continents with at least one beer, in display order: these are what players can pick. */
export const available = (Object.keys(CONTINENTS) as Continent[]).filter((c) =>
  beers.some((b) => b.continent === c),
)

const byId = new Map(beers.map((b) => [b.id, b]))
export const hasBeer = (id: string) => byId.has(id)
export const photoUrl = (file: string) =>
  `${import.meta.env.BASE_URL}photos/${encodeURIComponent(file)}`
export const beerById = (id: string) => byId.get(id)!
