import '@fontsource-variable/figtree'
import '@fontsource/alfa-slab-one/latin.css'
import '@fontsource/alfa-slab-one/latin-ext.css'
import './style.css'
import { hasBeer } from './beers'
import { loadGame, saveGame } from './storage'
import { showHome } from './home'
import { showGame } from './play'
import type { Game } from './types'

const app = document.getElementById('app')!

function home() {
  const saved = loadGame()
  const usable = saved && saved.phase !== 'final' && saved.beerIds.every(hasBeer)
  if (saved && !usable) saveGame(null)
  showHome(app, usable ? saved : null, play)
}

function play(game: Game) {
  void showGame(app, game, { home, play })
}

home()
