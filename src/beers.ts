import data from '../data/beers.json'
import type { Beer } from './types'

export const beers = data as Beer[]
const byId = new Map(beers.map((b) => [b.id, b]))
export const hasBeer = (id: string) => byId.has(id)
export const beerById = (id: string) => byId.get(id)!
