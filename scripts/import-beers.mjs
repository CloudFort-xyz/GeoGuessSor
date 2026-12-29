// Replaces one continent's beers and photos with a prepared batch.
//   node scripts/import-beers.mjs <folder with beers.json and images/> <continent>
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const [folder, continent] = process.argv.slice(2)
if (!folder || !['europe', 'north-america'].includes(continent)) {
  console.error('Usage: node scripts/import-beers.mjs <folder> <europe|north-america>')
  process.exit(1)
}
const root = join(import.meta.dirname, '..')
const target = join(root, 'data/beers.json')
const photos = join(root, 'public/photos')

/** Photos are cached for good on players' devices, so a changed photo needs a new name. */
const fingerprint = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8)

const incoming = JSON.parse(readFileSync(join(folder, 'beers.json'), 'utf8'))
const current = JSON.parse(readFileSync(target, 'utf8'))
const others = current.filter((b) => b.continent !== continent)
const taken = new Set(others.map((b) => b.id))

const beers = incoming.map((b) => {
  // Ids become file names, so nothing but plain slugs gets through.
  if (!/^[a-z0-9-]+$/.test(b.id)) throw new Error(`Bad id: ${b.id}`)
  if (taken.has(b.id)) throw new Error(`Duplicate id: ${b.id}`)
  taken.add(b.id)
  const image = b.photo && join(folder, 'images', basename(b.photo.file))
  if (image && !existsSync(image)) throw new Error(`Missing photo: ${image}`)
  return {
    id: b.id,
    name: b.name,
    brewery: b.brewery,
    country: b.country,
    continent,
    difficulty: b.difficulty.toLowerCase(),
    ...(b.note && { note: b.note }),
    ...(image && {
      photo: {
        file: `${b.id}-${fingerprint(image)}.jpg`,
        credit: b.photo.credit,
        licence: b.photo.licence,
        licenceUrl: b.photo.licenceUrl,
        source: b.photo.source,
        ...(b.photo.changes && { changes: b.photo.changes }),
      },
    }),
    locations: b.locations.map(({ lat, lon, town }) => ({ lat, lon, town })),
    image,
  }
})

for (const b of current) {
  if (b.continent === continent && b.photo) rmSync(join(photos, b.photo.file), { force: true })
}
for (const b of beers) {
  if (b.image) copyFileSync(b.image, join(photos, b.photo.file))
  delete b.image
}
const all = [...others, ...beers]
writeFileSync(target, `[\n${all.map((b) => `  ${JSON.stringify(b)}`).join(',\n')}\n]\n`)
console.log(`${continent}: ${beers.length} beers, ${beers.filter((b) => b.photo).length} photos. Total: ${all.length} beers.`)
