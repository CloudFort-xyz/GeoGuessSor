export type Difficulty = 'easy' | 'medium' | 'hard'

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
  source: string
}

export interface Beer {
  id: string
  name: string
  brewery: string
  country: string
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
}
