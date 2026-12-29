import { available, beers } from './beers'
import { CONTINENTS } from './continents'
import { EUROPE_PATH } from './europe'
import { matching, newGame, pickBeers } from './game'
import { esc } from './html'
import { addRecent, loadBest, loadRecent, loadSetup, saveSetup, type Setup } from './storage'
import type { Continent, Difficulty, Game } from './types'

export const COLOURS = ['#c8202f', '#1f5fbf', '#0b7a4b', '#7b3fa0']
const LEVELS: Difficulty[] = ['easy', 'medium', 'hard']
const LEVEL_NAMES = { easy: 'Famous', medium: 'Known', hard: 'Obscure' }

const DEFAULTS: Setup = {
  mode: 'solo',
  names: ['', ''],
  settings: { rounds: 5, timer: 0, levels: ['easy'], continents: ['europe'], show: 'photos', labels: true },
}

const radios = (name: string, legend: string, options: [number, string][], value: number) => `
<fieldset><legend>${legend}</legend><div class="choices">${options
  .map(
    ([v, text]) =>
      `<label><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''}><span>${text}</span></label>`,
  )
  .join('')}</div></fieldset>`

/** The start screen comes in steps, so that each one fits any screen without scrolling. */
export type Step = 'title' | 'players' | 'beers' | 'rules'

export function showHome(
  app: HTMLElement,
  saved: Game | null,
  play: (game: Game) => void,
  start: Step = 'title',
) {
  const setup: Setup = structuredClone(loadSetup() ?? DEFAULTS)
  setup.settings.continents = setup.settings.continents.filter((c) => available.includes(c))
  if (!setup.settings.continents.length) setup.settings.continents = available.slice(0, 1)
  const best = loadBest()

  app.className = 'home'
  app.innerHTML = `
<header class="foam">
  <h1>GeoGuessSör</h1>
  <p>See a beer. Guess where it was brewed.</p>
  <svg class="drip" viewBox="0 0 1200 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h1200v22c-22 30-70 30-92 2-20 44-92 46-114 2-18 22-58 22-74 0-16 40-96 58-124 6-24 18-62 16-82-6-20 34-86 36-110 4-18 38-104 48-130 2-26 26-72 20-90-4-18 30-82 34-106 2-20 42-104 40-124-2-18 20-56 18-72-2-20 28-62 26-82-4z"/></svg>
</header>
<svg class="europe" viewBox="0 0 900 862" aria-hidden="true">
  <path class="shade" d="${EUROPE_PATH}" transform="translate(0 9)"/><path d="${EUROPE_PATH}"/>
  ${[
    [330, 548, 0],
    [478, 565, 1],
    [240, 520, 2],
    [293, 762, 3],
    [560, 560, 0],
    [500, 330, 2],
  ]
    .map(
      ([x, y, c]) =>
        `<g transform="translate(${x} ${y})"><path d="M0 0-9-18H9z" fill="#12291f"/><circle cy="-30" r="17" fill="${COLOURS[c]}" stroke="#fff" stroke-width="4" stroke-dasharray="5 2.6"/></g>`,
    )
    .join('')}
</svg>
<div class="bubbles" aria-hidden="true">${[8, 21, 37, 52, 66, 79, 93]
    .map((x, i) => `<i style="left:${x}%;--s:${7 + ((i * 5) % 11)}px;--d:${7 + ((i * 3) % 6)}s;--w:${-i * 1.7}s"></i>`)
    .join('')}</div>
<main>
  <form class="card" autocomplete="off">
    <section data-step="title">
      ${
        saved
          ? `<button type="button" class="resume" id="resume">Continue your game<small>Beer ${saved.round + 1} of ${saved.beerIds.length}${
              saved.players.length > 1 ? `, ${saved.players.length} players` : ''
            }</small></button>`
          : ''
      }
      <button type="button" class="primary" data-mode="solo">Single player${best ? `<small>Your best score: ${Math.round(best * 100)}%</small>` : ''}</button>
      <button type="button" class="primary" data-mode="hotseat">Hot seat<small>2 to 4 players, one device</small></button>
      <button type="button" class="plain" id="about">About the data</button>
    </section>

    <section data-step="players">
      <header><button type="button" class="back" aria-label="Back">‹</button><h2 tabindex="-1">Who is playing?</h2></header>
      <div id="players"></div>
      <p class="hint">Everyone guesses the same beer, then passes the device on.</p>
      <button type="button" class="primary" id="to-beers">Next</button>
    </section>

    <section data-step="beers">
      <header><button type="button" class="back" aria-label="Back">‹</button><h2 tabindex="-1">Pick your beers</h2></header>
      <div class="groups">
      ${
        available.length > 1
          ? `<fieldset><legend>Continents</legend><div class="choices">${available
              .map(
                (c) =>
                  `<label><input type="checkbox" name="continent" value="${c}"><span>${CONTINENTS[c].name}</span></label>`,
              )
              .join('')}</div></fieldset>`
          : ''
      }
      <fieldset><legend>Show beers as</legend><div class="choices">${(
        [
          ['photos', 'Photos'],
          ['blurred', 'Blurred'],
          ['names', 'Name only'],
        ] as const
      )
        .map(
          ([v, text]) =>
            `<label><input type="radio" name="show" value="${v}" ${setup.settings.show === v ? 'checked' : ''}><span>${text}</span></label>`,
        )
        .join('')}</div></fieldset>
      <fieldset><legend>How well known</legend><div class="choices">${LEVELS.map(
        (l) => `<label><input type="checkbox" name="level" value="${l}"><span>${LEVEL_NAMES[l]}</span></label>`,
      ).join('')}</div></fieldset>
      <button type="button" class="rules" id="to-rules"><span id="summary"></span><b>Change</b></button>
      </div>
      <p class="hint" id="hint" role="status"></p>
      <button class="primary" id="start">Start game</button>
    </section>

    <section data-step="rules">
      <header><button type="button" class="back" aria-label="Back">‹</button><h2 tabindex="-1">Game length</h2></header>
      <div class="groups">
      ${radios('rounds', 'Beers', [[3, '3'], [5, '5'], [10, '10']], setup.settings.rounds)}
      ${radios('timer', 'Time per guess', [[0, 'No limit'], [30, '30 s'], [60, '60 s']], setup.settings.timer)}
      <label class="switch"><input type="checkbox" name="labels" ${setup.settings.labels ? 'checked' : ''}> Show place names on the map</label>
      </div>
      <button type="button" class="primary" id="done">Done</button>
    </section>
  </form>
</main>
<dialog class="about"><h2>About the data</h2>
  <p>${beers.length} beers from ${new Set(beers.map((b) => b.country)).size} countries. The answer is the beer's home brewery. If a beer has moved, its newer brewery can count too.</p>
  <p>Map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>. Brewery locations: <a href="https://www.openbrewerydb.org/">Open Brewery DB</a> and <a href="https://www.geonames.org/">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Photos: <a href="https://world.openfoodfacts.org/">Open Food Facts</a> contributors, credited after each guess.</p>
  <p>Beer names and labels belong to their owners. This is a fan project with no link to the breweries.</p>
  <button type="button">Close</button>
</dialog>`

  const form = app.querySelector('form')!
  const playersEl = app.querySelector<HTMLElement>('#players')!

  let step: Step = start
  function go(to: Step, focus = true) {
    step = to
    app.dataset.step = to
    for (const el of form.querySelectorAll<HTMLElement>('[data-step]')) el.hidden = el.dataset.step !== to
    if (focus) form.querySelector<HTMLElement>(`[data-step=${to}] h2`)?.focus()
  }
  const back = () =>
    go(step === 'rules' ? 'beers' : step === 'beers' && setup.mode === 'hotseat' ? 'players' : 'title')

  function drawPlayers() {
    playersEl.innerHTML = `<ul>${setup.names
      .map(
        (name, i) => `<li><i style="background:${COLOURS[i]}">${i + 1}</i>
        <input id="player-${i}" aria-label="Name of player ${i + 1}" maxlength="16" placeholder="Player ${i + 1}" value="${esc(name)}">
        ${setup.names.length > 2 ? `<button type="button" class="remove" data-remove="${i}" aria-label="Remove player ${i + 1}">×</button>` : ''}</li>`,
      )
      .join('')}</ul>
      ${setup.names.length < 4 ? '<button type="button" class="add" id="add">Add a player</button>' : ''}`
  }
  drawPlayers()

  /**
   * What a game would really use: choices without a single playable beer drop out,
   * and at least one stays on. The setup keeps the player's own picks for later.
   */
  function effective() {
    const { settings } = setup
    const has = (part: Partial<Setup['settings']>) => matching(beers, { ...settings, ...part }).length > 0
    const keep = <T>(chosen: T[], possible: T[]) => {
      const kept = chosen.filter((v) => possible.includes(v))
      return kept.length ? kept : possible.slice(0, 1)
    }
    const canContinents = available.filter((c) => has({ levels: LEVELS, continents: [c] }))
    const continents = keep(settings.continents, canContinents)
    const canLevels = LEVELS.filter((l) => has({ levels: [l], continents }))
    const levels = keep(settings.levels, canLevels)
    return { settings: { ...settings, continents, levels }, canContinents, canLevels }
  }

  function drawCount() {
    const { settings, canContinents, canLevels } = effective()
    const show = (name: string, on: string[], possible: string[]) => {
      for (const input of form.querySelectorAll<HTMLInputElement>(`[name=${name}]`)) {
        input.disabled = !possible.includes(input.value)
        input.checked = on.includes(input.value)
      }
    }
    show('continent', settings.continents, canContinents)
    show('level', settings.levels, canLevels)
    const noContinent = available.filter((c) => !canContinents.includes(c))
    const empty = LEVELS.filter((l) => !canLevels.includes(l))
    const missing = [
      ...noContinent.map((c) => CONTINENTS[c].name),
      ...empty.map((l) => LEVEL_NAMES[l]),
    ]
    const n = matching(beers, settings).length
    app.querySelector<HTMLButtonElement>('#start')!.disabled = n === 0
    app.querySelector('#hint')!.textContent = [
      settings.show === 'blurred' && 'Unblurring a photo halves the points for that guess.',
      settings.show !== 'names' && missing.length && `No photos yet: ${missing.join(', ')}.`,
      n === 0 ? 'No beers match these choices.' : n < settings.rounds && `Only ${n} beers match these choices.`,
    ]
      .filter(Boolean)
      .join(' ')
    app.querySelector('#summary')!.textContent =
      `${settings.rounds} beers, ${settings.timer ? `${settings.timer} s per guess` : 'no time limit'}`
  }
  drawCount()

  playersEl.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement
    setup.names[Number(input.id.split('-')[1])] = input.value
  })
  playersEl.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button')
    if (!button) return
    if (button.id === 'add') setup.names.push('')
    else setup.names.splice(Number(button.dataset.remove), 1)
    drawPlayers()
    if (button.id === 'add') app.querySelector<HTMLInputElement>(`#player-${setup.names.length - 1}`)?.focus()
  })
  form.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement
    if (!input.name) return
    if (input.name === 'rounds' || input.name === 'timer') {
      setup.settings[input.name] = Number(input.value)
    } else if (input.name === 'show') {
      setup.settings.show = input.value as Setup['settings']['show']
    } else if (input.name === 'labels') {
      setup.settings.labels = input.checked
    } else if (input.name === 'level' || input.name === 'continent') {
      const chosen = [...form.querySelectorAll<HTMLInputElement>(`[name=${input.name}]:checked`)].map((c) => c.value)
      // At least one has to stay on.
      if (!chosen.length) input.checked = true
      else {
        const off = [...form.querySelectorAll<HTMLInputElement>(`[name=${input.name}]:disabled`)].map((c) => c.value)
        if (input.name === 'level') {
          setup.settings.levels = [...chosen, ...off.filter((v) => setup.settings.levels.includes(v as Difficulty))] as Difficulty[]
        } else {
          setup.settings.continents = [...chosen, ...off.filter((v) => setup.settings.continents.includes(v as Continent))] as Continent[]
        }
      }
    }
    drawCount()
  })
  form.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button')
    if (!button) return
    if (button.dataset.mode) {
      setup.mode = button.dataset.mode as Setup['mode']
      go(setup.mode === 'hotseat' ? 'players' : 'beers')
    } else if (button.classList.contains('back')) back()
    else if (button.id === 'to-beers' || button.id === 'done') go('beers')
    else if (button.id === 'to-rules') go('rules')
    else if (button.id === 'resume') play(saved!)
    else if (button.id === 'about') about.showModal()
  })
  const about = app.querySelector<HTMLDialogElement>('dialog.about')!
  about.querySelector('button')!.addEventListener('click', () => about.close())

  form.addEventListener('submit', (e) => {
    e.preventDefault()
    // Enter in a name field moves on instead of starting the game.
    if (step !== 'beers') return go('beers')
    saveSetup(setup)
    const names = setup.mode === 'solo' ? ['You'] : setup.names
    const players = names.map((name, i) => ({ name: name.trim() || `Player ${i + 1}`, colour: COLOURS[i] }))
    const { settings } = effective()
    const ids = pickBeers(beers, settings, loadRecent())
    addRecent(ids)
    play(newGame(players, settings, ids))
  })
  go(start, false)
}
