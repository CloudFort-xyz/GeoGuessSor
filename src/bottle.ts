import { esc } from './html'
import type { Beer } from './types'

/** Drawn stand-in for beers that have no photo yet, or whose photo can't load offline. */
const LABELS = [
  ['#fff8e6', '#b3202c', '#1c2b22'],
  ['#1f4fa3', '#ffffff', '#ffffff'],
  ['#ffffff', '#0b6b45', '#12291f'],
  ['#c8202f', '#ffe9a8', '#ffffff'],
  ['#f7d154', '#7a1420', '#3a0c12'],
  ['#0d3b2e', '#f1c75b', '#ffffff'],
]
const GLASS = [
  ['#7a3d12', '#4d2306', '#b0672a'],
  ['#1f7a45', '#0f4d2a', '#4fb277'],
]

function hash(text: string): number {
  let h = 7
  for (const c of text) h = (h * 31 + c.codePointAt(0)!) >>> 0
  return h
}

function wrap(name: string): string[] {
  const lines: string[] = []
  for (const word of name.split(' ')) {
    const last = lines[lines.length - 1]
    if (last !== undefined && (last + ' ' + word).length <= 10) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

export function bottleSvg(beer: Beer): string {
  const h = hash(beer.id)
  const [paper, trim, ink] = LABELS[h % LABELS.length]
  const [glass, shade, light] = GLASS[(h >>> 4) % GLASS.length]
  const lines = wrap(beer.name)
  const longest = Math.max(...lines.map((l) => l.length))
  const size = Math.min(30, 142 / (longest * 0.76), 96 / lines.length)
  const top = 312 - ((lines.length - 1) * size * 1.12) / 2
  const text = lines
    .map((l, i) => `<text x="120" y="${(top + i * size * 1.12).toFixed(1)}">${esc(l)}</text>`)
    .join('')
  const body =
    'M96 34h48v74c0 34 46 46 46 98v232c0 14-10 22-24 22H74c-14 0-24-8-24-22V206c0-52 46-64 46-98z'
  return `<svg class="bottle" viewBox="0 0 240 480" role="img" aria-label="Drawn bottle labelled ${esc(beer.name)}">
<clipPath id="glass"><path d="${body}"/></clipPath>
<ellipse cx="122" cy="462" rx="82" ry="9" fill="#000" opacity=".18"/>
<path d="${body}" fill="${glass}"/>
<g clip-path="url(#glass)">
<path d="M150 20h60v460h-60c14-60 14-210 0-262-8-30-26-40-26-90z" fill="${shade}"/>
<path d="M64 214c0-36 40-52 42-100V40h8v76c0 48-36 60-36 104v224H64z" fill="${light}" opacity=".6"/>
<path d="M88 74h64v44H88z" fill="${trim}"/><path d="M128 74h24v44h-24z" fill="#000" opacity=".14"/>
<path d="M40 236h160v158H40z" fill="${paper}"/>
<path d="M40 236h160v11H40zM40 383h160v11H40z" fill="${trim}"/>
<path d="M166 236h40v158h-40z" fill="#000" opacity=".1"/>
</g>
<path d="M92 20h56l5 20-6 5-7-4-7 4-6-4-7 4-7-4-6 4-7-4-7 4-6-5z" fill="${trim}"/>
<g font-family="'Alfa Slab One',serif" font-size="${size.toFixed(1)}" fill="${ink}" text-anchor="middle" dominant-baseline="middle">${text}</g>
</svg>`
}
