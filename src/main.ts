import '@fontsource-variable/figtree'
import '@fontsource/alfa-slab-one/latin.css'
import '@fontsource/alfa-slab-one/latin-ext.css'
import './style.css'
import { beers, hasBeer, photoUrl } from './beers'
import { loadGame, saveGame } from './storage'
import { showHome, type Step } from './home'
import { showGame } from './play'
import type { Game } from './types'

const app = document.getElementById('app')!

function home(step?: Step) {
  const saved = loadGame()
  const usable = saved && saved.phase !== 'final' && saved.beerIds.every(hasBeer)
  if (saved && !usable) saveGame(null)
  showHome(app, usable ? saved : null, play, step)
}

function play(game: Game) {
  void showGame(app, game, { home, play })
}

home()

/** The installed app fetches all photos in the background, so photo games work offline too. */
async function savePhotos() {
  if (!matchMedia('(display-mode: standalone)').matches || !navigator.onLine) return
  await navigator.serviceWorker?.ready
  for (const beer of beers) if (beer.photo) await fetch(photoUrl(beer.photo.file)).catch(() => {})
}
// Ask the browser not to clear the list of seen beers when it runs low on space.
void navigator.storage?.persist?.().catch(() => {})
window.addEventListener('load', () => setTimeout(savePhotos, 4000))
