import type { Game, Settings } from './types'

const PREFIX = 'geoguessor.'

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Private browsing or a full disk: the game still works, it just isn't remembered.
  }
}

export interface Setup {
  mode: 'solo' | 'hotseat'
  names: string[]
  settings: Settings
}

export const loadGame = () => {
  const game = read<Game>('game')
  if (game?.version !== 1) return null
  // Games saved before continents existed were all played in Europe.
  game.settings.continents ??= ['europe']
  game.settings.show ??= 'photos'
  return game
}
export const saveGame = (game: Game | null) => write('game', game)

export const loadSetup = () => {
  const setup = read<Setup>('setup')
  if (setup) {
    setup.settings.continents ??= ['europe']
    setup.settings.show ??= 'photos'
  }
  return setup
}
export const saveSetup = (setup: Setup) => write('setup', setup)

export const loadRecent = () => read<string[]>('recent') ?? []
export const addRecent = (ids: string[]) =>
  write('recent', [...ids, ...loadRecent().filter((id) => !ids.includes(id))].slice(0, 40))

/** Best solo score as a share of the maximum, so games of any length compare. */
export const loadBest = () => read<number>('best') ?? 0
export const saveBest = (share: number) => write('best', share)
