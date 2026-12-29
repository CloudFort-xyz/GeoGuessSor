import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { FeatureCollection } from 'geojson'
import { CONTINENTS } from './continents'
import type { Beer, Continent, Guess, Player, Point } from './types'
import { esc } from './html'

interface Place {
  n: string
  lat: number
  lon: number
  /** Zoom level from which the label appears */
  z: number
  /** 0 for towns, 1 for countries, 2 for US states and Canadian provinces */
  c: 0 | 1 | 2
}

interface MapData {
  countries: FeatureCollection
  lakes: FeatureCollection
  states: FeatureCollection
  places: Place[]
}

let cache: Promise<MapData> | null = null

export function loadMapData(): Promise<MapData> {
  cache ??= Promise.all(
    ['countries', 'lakes', 'states', 'places'].map(async (name) => {
      const res = await fetch(`${import.meta.env.BASE_URL}map/${name}.json`)
      if (!res.ok) throw new Error(`Map file ${name} failed to load (${res.status})`)
      return res.json()
    }),
  ).then(([countries, lakes, states, places]) => ({ countries, lakes, states, places }))
  cache.catch(() => (cache = null))
  return cache
}

const cap = (colour: string, text: string) =>
  L.divIcon({
    className: 'pin',
    iconSize: [36, 46],
    iconAnchor: [18, 45],
    html: `<svg viewBox="0 0 36 46" aria-hidden="true"><path d="M18 45 9 29h18z" fill="#12291f"/><path d="M18 1l4 3 5-1 2 5 5 2-1 5 2 4-4 4 0 5-5 1-3 4-5-2-5 2-3-4-5-1 0-5-4-4 2-4-1-5 5-2 2-5 5 1z" fill="${colour}" stroke="#fff" stroke-width="1.6"/><text x="18" y="22.5" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">${esc(text)}</text></svg>`,
  })

const brewery = (main: boolean) =>
  L.divIcon({
    className: 'pin brewery',
    iconSize: main ? [44, 44] : [32, 32],
    iconAnchor: main ? [22, 22] : [16, 16],
    html: `<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="#12291f" stroke="#fff" stroke-width="2.5"/><path d="M13 15h14v17H13z" fill="#f6b21b"/><path d="M27 18h3a4 4 0 0 1 4 4v3a4 4 0 0 1-4 4h-3" fill="none" stroke="#f6b21b" stroke-width="2.6"/><path d="M12 17a4 4 0 0 1 3-6 5 5 0 0 1 9-1 4 4 0 0 1 4 7z" fill="#fff"/></svg>`,
  })

export class GameMap {
  readonly map: L.Map
  private readonly view: L.LatLngBounds
  private readonly marks = L.layerGroup()
  private readonly labels = L.layerGroup()
  private pin: L.Marker | null = null
  private places: Place[] = []
  private onPin: ((p: Point) => void) | null = null
  private pinColour = '#c8202f'
  private pinText = ''
  private readonly resize: ResizeObserver

  constructor(
    el: HTMLElement,
    data: MapData,
    showLabels: boolean,
    continents: Continent[],
  ) {
    const around = (key: 'view' | 'limits') =>
      continents.reduce(
        (all, c) => all.extend(CONTINENTS[c][key]),
        L.latLngBounds(CONTINENTS[continents[0]][key]),
      )
    this.view = around('view')
    const renderer = L.canvas({ padding: 0.4 })
    this.map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      maxBounds: around('limits'),
      maxBoundsViscosity: 0.9,
      minZoom: 1.25,
      maxZoom: 10,
      zoomSnap: 0.25,
      wheelPxPerZoomLevel: 90,
      renderer,
    })
    L.control.zoom({ position: 'topright' }).addTo(this.map)
    this.map.fitBounds(this.view)
    L.geoJSON(data.countries, {
      interactive: false,
      style: { color: '#b08a3e', weight: 1, fillColor: '#fff6dc', fillOpacity: 1 },
    }).addTo(this.map)
    L.geoJSON(data.states, {
      interactive: false,
      style: { color: '#d8bd82', weight: 1, fill: false },
    }).addTo(this.map)
    L.geoJSON(data.lakes, {
      interactive: false,
      style: { stroke: false, fillColor: '#8cc9d6', fillOpacity: 1 },
    }).addTo(this.map)
    this.marks.addTo(this.map)
    if (showLabels) {
      this.places = data.places
      this.labels.addTo(this.map)
      this.map.on('moveend', () => this.drawLabels())
      this.drawLabels()
    }
    this.map.on('click', (e) => this.place(e.latlng))
    // Keyboard play: arrows pan and +/- zoom (Leaflet), Enter or Space drops a pin in the middle.
    el.addEventListener('keydown', (e) => {
      if (e.target !== el || (e.key !== 'Enter' && e.key !== ' ')) return
      e.preventDefault()
      this.place(this.map.getCenter())
    })
    this.resize = new ResizeObserver(() => this.map.invalidateSize({ pan: false }))
    this.resize.observe(el)
  }

  private drawLabels() {
    this.labels.clearLayers()
    const zoom = this.map.getZoom()
    const view = this.map.getBounds().pad(-0.01)
    const taken: [number, number, number, number][] = []
    for (const place of this.places) {
      if (place.z > zoom || (place.c && zoom > 7.5) || (place.c === 1 && place.n === 'United States' && zoom >= 4.5) || !view.contains([place.lat, place.lon])) continue
      const at = this.map.latLngToContainerPoint([place.lat, place.lon])
      const w = place.n.length * (place.c ? 8 : 6.6) + 10
      const box: [number, number, number, number] = place.c
        ? [at.x - w / 2, at.y - 10, at.x + w / 2, at.y + 10]
        : [at.x - 5, at.y - 9, at.x + w + 6, at.y + 9]
      if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue
      taken.push(box)
      this.labels.addLayer(
        L.marker([place.lat, place.lon], {
          interactive: false,
          keyboard: false,
          icon: L.divIcon({
            className: `map-label ${['town', 'country', 'state'][place.c]}`,
            iconSize: [0, 0],
            html: `<span>${esc(place.n)}</span>`,
          }),
        }),
      )
    }
  }

  private place(at: L.LatLng) {
    if (!this.onPin) return
    const point = { lat: at.lat, lon: at.lng }
    if (this.pin) this.pin.setLatLng(at)
    else {
      this.pin = L.marker(at, {
        icon: cap(this.pinColour, this.pinText),
        draggable: true,
        keyboard: false,
        zIndexOffset: 1000,
      })
      this.pin.on('dragend', () => {
        const p = this.pin!.getLatLng()
        this.onPin?.({ lat: p.lat, lon: p.lng })
      })
      this.marks.addLayer(this.pin)
    }
    this.onPin(point)
  }

  private clear() {
    this.marks.clearLayers()
    this.pin = null
    this.onPin = null
  }

  /** Empty map, not accepting pins: used while the device changes hands. */
  idle() {
    this.clear()
    // A quick player can leave the result while it is still zooming in. Finish that zoom now,
    // or it would end after this and move the map back to the last beer.
    ;(this.map as unknown as { _onZoomTransitionEnd(): void })._onZoomTransitionEnd()
    // The layout may have just changed, and fitting to a stale size cuts the view off.
    this.map.invalidateSize({ pan: false })
    this.map.fitBounds(this.view, { animate: false })
  }

  startGuess(player: Player, initial: string, onPin: (p: Point) => void) {
    this.idle()
    this.pinColour = player.colour
    this.pinText = initial
    this.onPin = onPin
  }

  reveal(beer: Beer, players: Player[], guesses: (Guess | null)[], initials: string[]) {
    this.clear()
    this.map.invalidateSize({ pan: false })
    const seen: L.LatLngExpression[] = []
    beer.locations.forEach((loc, i) => {
      const used = i === 0 || guesses.some((g) => g?.point && g.nearest === i)
      if (used) seen.push([loc.lat, loc.lon])
      this.marks.addLayer(
        L.marker([loc.lat, loc.lon], {
          icon: brewery(i === 0),
          interactive: true,
          keyboard: false,
          zIndexOffset: 500,
        }).bindTooltip(esc(loc.town), {
          permanent: true,
          // Main town below its pin, extra ones above, so close pairs stay readable.
          direction: i === 0 ? 'bottom' : 'top',
          offset: [0, i === 0 ? 20 : -14],
          className: 'town-tip',
        }),
      )
    })
    guesses.forEach((guess, p) => {
      if (!guess?.point) return
      const target = beer.locations[guess.nearest]
      const from: L.LatLngExpression = [guess.point.lat, guess.point.lon]
      seen.push(from)
      this.marks.addLayer(
        L.polyline([from, [target.lat, target.lon]], {
          color: players[p].colour,
          weight: 3,
          dashArray: '2 8',
          interactive: false,
        }),
      )
      this.marks.addLayer(
        L.marker(from, { icon: cap(players[p].colour, initials[p]), interactive: false, keyboard: false }),
      )
    })
    const pad: L.PointExpression = [48, 60]
    this.map.fitBounds(L.latLngBounds(seen).pad(0.15), { paddingTopLeft: pad, paddingBottomRight: pad, maxZoom: 7 })
  }

  destroy() {
    this.resize.disconnect()
    this.onPin = null
    // Leaflet fails if a map goes away in the middle of a zoom animation (0.25 s), so let it finish.
    setTimeout(() => this.map.remove(), 500)
  }
}
