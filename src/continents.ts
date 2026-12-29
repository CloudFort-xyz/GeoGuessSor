import type { Continent } from './types'

interface ContinentInfo {
  name: string
  /** What the map shows at the start of a guess: [south, west], [north, east] */
  view: [[number, number], [number, number]]
  /** Distance scale of the score curve: bigger continents forgive bigger misses. */
  decayKm: number
}

/** To add a continent, add it here and to the Continent type, then add its beers. */
export const CONTINENTS: Record<Continent, ContinentInfo> = {
  europe: { name: 'Europe', view: [[34, -12], [66, 34]], decayKm: 600 },
  'north-america': { name: 'North America', view: [[22, -126], [52, -66]], decayKm: 900 },
}
