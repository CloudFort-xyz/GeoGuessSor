import { beerById, beers, photoUrl } from './beers'
import {
  currentPlayer,
  MAX_POINTS,
  newGame,
  nextRound,
  pickBeers,
  scoreGuess,
  standings,
  submitGuess,
  totals,
} from './game'
import { distance, esc, number, pointsWord, safeUrl } from './html'
import { GameMap, loadMapData } from './map'
import { loadBest, loadSeen, markSeen, saveBest, saveGame } from './storage'
import type { Beer, Game, Point } from './types'

interface Nav {
  home: (step?: 'beers') => void
  play: (game: Game) => void
}

let cleanup: (() => void) | null = null

/** One letter per player for the map pins; numbers when two names share a letter. */
function initials(game: Game): string[] {
  if (game.players.length === 1) return ['']
  const letters = game.players.map((p) => [...p.name][0].toUpperCase())
  return new Set(letters).size === letters.length ? letters : letters.map((_, i) => String(i + 1))
}

export async function showGame(app: HTMLElement, start: Game, nav: Nav) {
  cleanup?.()
  let game = start
  let pin: Point | null = null
  let ticking = 0
  let map: GameMap | null = null
  let closed = false

  const solo = game.players.length === 1
  const letters = initials(game)

  app.className = 'play'
  delete app.dataset.step
  app.innerHTML = `
<header class="bar">
  <button type="button" id="quit" aria-label="Leave game">×</button>
  <p id="round"></p>
  <p id="clock" role="timer" hidden></p>
  <p id="score"></p>
</header>
<section class="beer" aria-label="Beer"></section>
<div class="map-wrap"><div id="map" tabindex="0" aria-label="Map. Click to place your pin, or press Enter to place it in the middle."></div></div>
<section class="panel" aria-live="polite"></section>
<dialog class="zoom"><button type="button" aria-label="Close photo">×</button><div></div></dialog>
<dialog class="leave"><h2>Leave this game?</h2><p>It is saved on this device, so you can continue from the start screen.</p><div><button type="button" value="stay">Keep playing</button><button type="button" value="go">Leave</button></div></dialog>`

  const $ = <T extends HTMLElement>(s: string) => app.querySelector<T>(s)!
  const beerEl = $('.beer')
  const panel = $('.panel')
  const clock = $('#clock')
  const zoom = $<HTMLDialogElement>('.zoom')
  const leave = $<HTMLDialogElement>('.leave')

  const close = () => {
    closed = true
    clearInterval(ticking)
    map?.destroy()
    map = null
    cleanup = null
  }
  cleanup = close

  function goHome() {
    close()
    nav.home()
  }

  $('#quit').addEventListener('click', () => leave.showModal())
  leave.addEventListener('click', (e) => {
    const value = (e.target as HTMLButtonElement).value
    if (value === 'go') goHome()
    else if (value === 'stay') leave.close()
  })
  zoom.addEventListener('click', () => zoom.close())

  const picture = (beer: Beer) =>
    beer.photo ? `<img src="${photoUrl(beer.photo.file)}" alt="${esc(beer.name)}">` : ''

  function drawBeer(beer: Beer | null) {
    if (!beer) {
      beerEl.innerHTML = ''
      return
    }
    const byName = () => {
      app.classList.add('by-name')
      beerEl.innerHTML = `<h2>${esc(beer.name)}</h2>`
    }
    if (!beer.photo || game.settings.show === 'names') return byName()
    app.classList.remove('by-name')
    const blurred = game.settings.show === 'blurred' && game.phase === 'guess' && !game.peeked
    const paid = game.settings.show === 'blurred' && game.phase === 'guess' && game.peeked
    beerEl.classList.toggle('blurred', blurred)
    beerEl.innerHTML = blurred
      ? `<button type="button" class="photo" aria-label="Enlarge the blurred photo"><img src="${photoUrl(beer.photo.file)}" alt="Blurred photo of a beer"></button><button type="button" id="peek">Unblur for half the points</button>`
      : `<button type="button" class="photo" aria-label="Enlarge ${esc(beer.name)}">${picture(beer)}</button><h2>${esc(beer.name)}${paid ? ' <small>Half points</small>' : ''}</h2>`
    beerEl.querySelector('#peek')?.addEventListener('click', () => {
      // Only the photo changes: the pin and the clock carry on.
      game = { ...game, peeked: true }
      saveGame(game)
      drawBeer(beer)
      beerEl.querySelector<HTMLElement>('.photo')!.focus()
    })
    // A photo that can't load (offline, not seen before) leaves the name to play with.
    beerEl.querySelector('img')!.addEventListener('error', byName)
    beerEl.querySelector('.photo')!.addEventListener('click', () => {
      zoom.classList.toggle('blurred', blurred)
      zoom.querySelector('div')!.innerHTML = beerEl.querySelector('.photo')!.innerHTML
      zoom.showModal()
    })
  }

  function set(next: Game) {
    zoom.close()
    game = next
    saveGame(game)
    draw()
  }

  function submit() {
    clearInterval(ticking)
    set(submitGuess(game, scoreGuess(beerById(game.beerIds[game.round]), pin, game.peeked)))
  }

  function startClock() {
    clearInterval(ticking)
    clock.hidden = !game.settings.timer
    if (!game.settings.timer) return
    const end = Date.now() + game.settings.timer * 1000
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      clock.textContent = `${left} s`
      clock.classList.toggle('low', left <= 10)
      if (left === 0) submit()
    }
    ticking = window.setInterval(tick, 250)
    tick()
  }

  function draw() {
    app.dataset.phase = game.phase
    $('#round').textContent = `Beer ${game.round + 1} of ${game.beerIds.length}`
    $('#score').textContent = solo ? `${number(totals(game)[0])} ${pointsWord(totals(game)[0])}` : ''
    clock.hidden = true
    pin = null
    if (game.phase === 'handover') drawHandover()
    else if (game.phase === 'guess') drawGuess()
    else if (game.phase === 'reveal') drawReveal()
    else drawFinal()
  }

  function drawHandover() {
    map?.idle()
    drawBeer(null)
    const player = game.players[currentPlayer(game)]
    const colour = `background:${player.colour}`
    panel.innerHTML = `<div class="handover" style="${colour}"><p>${game.turn ? 'Guess locked in. Pass the device to' : `Beer ${game.round + 1}. First up:`}</p><h2>${esc(player.name)}</h2><button type="button" class="primary" id="ready">I'm ready</button></div>`
    const ready = $('#ready')
    ready.addEventListener('click', () => set({ ...game, phase: 'guess' }))
    ready.focus()
  }

  function drawGuess() {
    markSeen(game.beerIds[game.round])
    const p = currentPlayer(game)
    const player = game.players[p]
    drawBeer(beerById(game.beerIds[game.round]))
    panel.innerHTML = `<div class="guess">${solo ? '' : `<p class="who"><i style="background:${player.colour}">${esc(letters[p])}</i>${esc(player.name)}</p>`}<button type="button" class="primary" id="submit" disabled>Tap the map to place your pin</button></div>`
    const button = $<HTMLButtonElement>('#submit')
    button.addEventListener('click', submit)
    map?.startGuess(player, letters[p], (point) => {
      pin = point
      button.disabled = false
      button.textContent = 'Lock in guess'
    })
    startClock()
  }

  function drawReveal() {
    const beer = beerById(game.beerIds[game.round])
    const row = game.guesses[game.round]
    const home = beer.locations[0]
    drawBeer(beer)
    const last = game.round + 1 === game.beerIds.length
    const others = beer.locations.slice(1).map((l) => l.town)
    const alsoCounts = others.length ? ` Also accepted: ${others.join(', ')}.` : ''
    const order = row
      .map((guess, p) => ({ guess: guess!, p }))
      .sort((a, b) => b.guess.points - a.guess.points)
    const total = totals(game)
    const result = solo
      ? `<p class="points"><strong>${number(row[0]!.points)}</strong> ${pointsWord(row[0]!.points)}</p><meter min="0" max="${MAX_POINTS}" value="${row[0]!.points}">${row[0]!.points}</meter><p>${row[0]!.km === null ? 'No pin placed in time.' : `Your pin was ${distance(row[0]!.km)} away${row[0]!.nearest ? ` from ${esc(beer.locations[row[0]!.nearest].town)}` : ''}.`}${row[0]!.peeked ? ' Points halved for unblurring.' : ''}</p>`
      : `<ol class="scores">${order
          .map(
            ({ guess, p }) =>
              `<li><i style="background:${game.players[p].colour}">${esc(letters[p])}</i><b>${esc(game.players[p].name)}</b><span>${guess.km === null ? 'no pin' : distance(guess.km)}</span><strong>+${number(guess.points)}</strong><small>${number(total[p])} total${guess.peeked ? ', halved for unblurring' : ''}</small></li>`,
          )
          .join('')}</ol>`
    const photo = game.settings.show === 'names' ? undefined : beer.photo
    const source = photo && safeUrl(photo.source)
    const licence = photo?.licenceUrl && safeUrl(photo.licenceUrl)
    panel.innerHTML = `<div class="reveal"><h2>${esc(home.town)}, ${esc(beer.country)}</h2><p class="brewery-name">${esc(beer.name === beer.brewery ? beer.name : `${beer.name}, ${beer.brewery}`)}</p>${result}${beer.note || alsoCounts ? `<p class="note">${esc((beer.note ?? '') + alsoCounts)}</p>` : ''}${
      photo
        ? `<p class="credit">Photo: ${source ? `<a href="${esc(source)}" target="_blank" rel="noopener">${esc(photo.credit)}</a>` : esc(photo.credit)}, ${licence ? `<a href="${esc(licence)}" target="_blank" rel="noopener">${esc(photo.licence)}</a>` : esc(photo.licence)}${photo.changes ? ` (${esc(photo.changes)})` : ''}</p>`
        : ''
    }<button type="button" class="primary" id="next">${last ? 'See final result' : 'Next beer'}</button></div>`
    map?.reveal(beer, game.players, row, letters)
    const next = $('#next')
    next.addEventListener('click', () => set(nextRound(game)))
    next.focus({ preventScroll: true })
  }

  function drawFinal() {
    const table = standings(game)
    const max = game.beerIds.length * MAX_POINTS
    saveGame(null)
    let title: string
    if (solo) {
      const share = table[0].points / max
      const record = share > loadBest()
      if (record) saveBest(share)
      title = record ? 'New personal best' : share > 0.8 ? 'Brewmaster' : share > 0.5 ? 'Solid regular' : 'Another round?'
    } else {
      const winners = table.filter((s) => s.place === 1).map((s) => game.players[s.player].name)
      title = winners.length > 1 ? `Tie: ${winners.join(' and ')}` : `${winners[0]} wins`
    }
    const finished = game
    close()
    app.className = 'final'
    app.innerHTML = `<main><h1>${esc(title)}</h1>
${
  solo
    ? `<p class="total"><strong>${number(table[0].points)}</strong> of ${number(max)} points</p>`
    : `<ol class="podium">${table
        .map(
          (s) =>
            `<li style="--w:${Math.max(4, (s.points / Math.max(1, table[0].points)) * 100)}%;--c:${finished.players[s.player].colour}"><b>${s.place}. ${esc(finished.players[s.player].name)}</b><strong>${number(s.points)}</strong></li>`,
        )
        .join('')}</ol>`
}
<div class="actions"><button type="button" class="primary" id="again">Play again</button><button type="button" id="home">Change settings</button></div>
<h2>The beers</h2>
<ul class="recap">${finished.beerIds
      .map((id, r) => {
        const beer = beerById(id)
        return `<li>${picture(beer)}<div><h3>${esc(beer.name)}</h3><p>${esc(beer.locations[0].town)}, ${esc(beer.country)}</p><p class="marks">${finished.guesses[
          r
        ]
          .map(
            (g, p) =>
              `<span>${solo ? '' : `<i style="background:${finished.players[p].colour}">${esc(letters[p])}</i>`}${number(g!.points)}${solo && g!.km !== null ? ` ${pointsWord(g!.points)}, ${distance(g!.km)}` : ''}</span>`,
          )
          .join('')}</p></div></li>`
      })
      .join('')}</ul></main>`
    app
      .querySelectorAll('.recap img')
      .forEach((img) => img.addEventListener('error', () => img.remove()))
    window.scrollTo(0, 0)
    app.querySelector('#home')!.addEventListener('click', () => nav.home('beers'))
    app.querySelector('#again')!.addEventListener('click', () => {
      const ids = pickBeers(beers, finished.settings, loadSeen())
      nav.play(newGame(finished.players, finished.settings, ids))
    })
  }

  panel.innerHTML = '<p class="loading">Unrolling the map…</p>'
  try {
    const data = await loadMapData()
    if (closed) return
    map = new GameMap($('#map'), data, game.settings.labels, game.settings.continents)
  } catch {
    if (closed) return
    panel.innerHTML =
      '<div class="guess"><p>The map could not load. Check your connection.</p><button type="button" class="primary" id="retry">Try again</button></div>'
    $('#retry').addEventListener('click', () => nav.play(game))
    return
  }
  // Fetch the whole game's photos up front, so losing the connection doesn't spoil it.
  if (game.settings.show !== 'names') {
    for (const { photo } of game.beerIds.map(beerById)) if (photo) new Image().src = photoUrl(photo.file)
  }
  set(game)
}
