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

export function showHome(app: HTMLElement, saved: Game | null, play: (game: Game) => void) {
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
  ${
    saved
      ? `<section class="resume"><p>Game in progress: round ${saved.round + 1} of ${saved.beerIds.length}${
          saved.players.length > 1 ? `, ${saved.players.length} players` : ''
        }</p><button type="button" id="resume">Continue</button></section>`
      : ''
  }
  <form class="setup" autocomplete="off">
    <fieldset class="mode"><legend class="sr">Mode</legend>
      <label><input type="radio" name="mode" value="solo" ${setup.mode === 'solo' ? 'checked' : ''}><span>Single player</span></label>
      <label><input type="radio" name="mode" value="hotseat" ${setup.mode === 'hotseat' ? 'checked' : ''}><span>Hot seat</span></label>
    </fieldset>
    <section id="players" aria-label="Players"></section>
    ${
      available.length > 1
        ? `<fieldset><legend>Continents</legend><div class="choices">${available
            .map(
              (c) =>
                `<label><input type="checkbox" name="continent" value="${c}" ${setup.settings.continents.includes(c) ? 'checked' : ''}><span>${CONTINENTS[c].name}</span></label>`,
            )
            .join('')}</div></fieldset>`
        : ''
    }
    <fieldset><legend>Show beers as</legend><div class="choices">
      <label><input type="radio" name="show" value="photos" ${setup.settings.show === 'photos' ? 'checked' : ''}><span>Photos</span></label>
      <label><input type="radio" name="show" value="blurred" ${setup.settings.show === 'blurred' ? 'checked' : ''}><span>Blurred</span></label>
      <label><input type="radio" name="show" value="names" ${setup.settings.show === 'names' ? 'checked' : ''}><span>Name only</span></label>
    </div><p class="hint" id="show-hint"></p></fieldset>
    ${radios('rounds', 'Beers', [[3, '3'], [5, '5'], [10, '10']], setup.settings.rounds)}
    ${radios('timer', 'Time per guess', [[0, 'No limit'], [30, '30 s'], [60, '60 s']], setup.settings.timer)}
    <fieldset><legend>Which beers</legend><div class="choices">${LEVELS.map(
      (l) =>
        `<label><input type="checkbox" name="level" value="${l}" ${setup.settings.levels.includes(l) ? 'checked' : ''}><span>${LEVEL_NAMES[l]}</span></label>`,
    ).join('')}</div><p class="hint" id="hint"></p></fieldset>
    <label class="switch"><input type="checkbox" name="labels" ${setup.settings.labels ? 'checked' : ''}> Show country and town names on the map</label>
    <button class="primary" id="start">Start game</button>
    <p class="count" id="count" role="status"></p>
    <p class="best" ${best ? '' : 'hidden'}>Your best single player score: ${Math.round(best * 100)}%</p>
  </form>
  <details class="about"><summary>About the data</summary>
    <p>${beers.length} beers from ${new Set(beers.map((b) => b.country)).size} countries. The answer is the beer's home brewery. If a beer has moved, its newer brewery can count too.</p>
    <p>Map: <a href="https://www.naturalearthdata.com/">Natural Earth</a>. Brewery locations: <a href="https://www.openbrewerydb.org/">Open Brewery DB</a> and <a href="https://www.geonames.org/">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Photos: <a href="https://world.openfoodfacts.org/">Open Food Facts</a> contributors, credited after each guess. Beer names and labels belong to their owners. This is a fan project with no link to the breweries.</p>
  </details>
</main>`

  const form = app.querySelector('form')!
  const playersEl = app.querySelector<HTMLElement>('#players')!

  function drawPlayers() {
    playersEl.hidden = setup.mode === 'solo'
    playersEl.innerHTML = `<ul>${setup.names
      .map(
        (name, i) => `<li><i style="background:${COLOURS[i]}">${i + 1}</i>
        <input id="player-${i}" aria-label="Name of player ${i + 1}" maxlength="16" placeholder="Player ${i + 1}" value="${esc(name)}">
        ${setup.names.length > 2 ? `<button type="button" class="remove" data-remove="${i}" aria-label="Remove player ${i + 1}">×</button>` : ''}</li>`,
      )
      .join('')}</ul>
      ${setup.names.length < 4 ? '<button type="button" class="add" id="add">Add a player</button>' : ''}
      <p>Everyone guesses the same beer, then passes the device on.</p>`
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
    app.querySelector('#show-hint')!.textContent =
      settings.show === 'blurred' ? 'You can unblur a photo, but that guess then earns half the points.' : ''
    const missing = [
      ...noContinent.map((c) => CONTINENTS[c].name),
      ...empty.map((l) => LEVEL_NAMES[l]),
    ]
    app.querySelector('#hint')!.textContent =
      missing.length && settings.show !== 'names'
        ? `No photos yet: ${missing.join(', ')}. Play those with "Name only".`
        : ''
    const n = matching(beers, settings).length
    app.querySelector<HTMLButtonElement>('#start')!.disabled = n === 0
    app.querySelector('#count')!.textContent =
      n === 0 ? 'No beers match these choices.' : n < settings.rounds ? `Only ${n} beers match these choices.` : ''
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
    if (input.name === 'mode') {
      setup.mode = input.value as Setup['mode']
      drawPlayers()
    } else if (input.name === 'rounds' || input.name === 'timer') {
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
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    saveSetup(setup)
    const names = setup.mode === 'solo' ? ['You'] : setup.names
    const players = names.map((name, i) => ({ name: name.trim() || `Player ${i + 1}`, colour: COLOURS[i] }))
    const { settings } = effective()
    const ids = pickBeers(beers, settings, loadRecent())
    addRecent(ids)
    play(newGame(players, settings, ids))
  })
  app.querySelector('#resume')?.addEventListener('click', () => play(saved!))
}
