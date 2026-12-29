export type Difficulty = 'easy' | 'medium' | 'hard'
export type Continent = 'europe' | 'north-america'

/** An accepted answer. The first location of a beer is its original home. */
export interface BeerLocation {
  lat: number
  lon: number
  town: string
  label?: string
}

export interface Photo {
  /** File name inside public/photos */
  file: string
  credit: string
  licence: string
  licenceUrl?: string
  source: string
  /** What was done to the original, e.g. "resized, cropped" */
  changes?: string
}

export interface Beer {
  id: string
  name: string
  brewery: string
  country: string
  continent: Continent
  difficulty: Difficulty
  note?: string
  photo?: Photo
  locations: BeerLocation[]
}

export interface Point {
  lat: number
  lon: number
}

export interface Guess {
  /** null when the timer ran out before a pin was placed */
  point: Point | null
  km: number | null
  points: number
  /** Index of the accepted location the guess was scored against */
  nearest: number
  /** The player unblurred the photo, which halved the points */
  peeked?: boolean
}

export interface Player {
  name: string
  colour: string
}

export interface Settings {
  rounds: number
  /** Seconds per guess, 0 for no limit */
  timer: number
  levels: Difficulty[]
  continents: Continent[]
  /**
   * Photos and blurred leave out beers without a photo; names can use every beer.
   * Blurred hides the name too, until the player pays for a clear look.
   */
  show: 'photos' | 'blurred' | 'names'
  labels: boolean
}

export type Phase = 'handover' | 'guess' | 'reveal' | 'final'

export interface Game {
  version: 1
  players: Player[]
  settings: Settings
  beerIds: string[]
  round: number
  /** How many players have already guessed this round */
  turn: number
  /** guesses[round][player] */
  guesses: (Guess | null)[][]
  phase: Phase
  /** The current player has unblurred the photo. Saved, so reloading doesn't undo the penalty. */
  peeked?: boolean
}
