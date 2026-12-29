# GeoGuessSör

See a beer, guess on a map where it was brewed. Play alone, or pass one device around with 2 to 4 players ("hot seat"). It installs as an app and works offline.

## Run it

```sh
npm install
npm run dev      # local server
npm test         # game rules and beer data checks
npm run build    # type check and production build in dist/
```

Every push to `main` is tested and deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Beer data

`data/beers.json` holds one record per beer:

```json
{
  "id": "carlsberg",
  "name": "Carlsberg",
  "brewery": "Carlsberg",
  "country": "Denmark",
  "continent": "europe",
  "difficulty": "easy",
  "note": "Shown after the guess.",
  "photo": { "file": "carlsberg-1a2b3c4d.jpg", "credit": "Name", "licence": "CC BY-SA 3.0", "licenceUrl": "https://…", "source": "https://…", "changes": "resized" },
  "locations": [
    { "lat": 55.67594, "lon": 12.56553, "town": "Copenhagen" },
    { "lat": 55.55, "lon": 9.73, "town": "Fredericia" }
  ]
}
```

- `locations` lists every accepted answer, the original home first. A guess is scored against the closest one.
- `continent` is `europe` or `north-america`. The start screen offers every continent that has beers. New ones go in `src/continents.ts`.
- `photo` is optional. The file goes in `public/photos/`, and its name ends in a fingerprint of its content, so players who have the old photo cached get the new one. The import script does this. Beers without a photo only appear in "Name only" games. Photos keep their own licences, given with each record.
- `node scripts/import-beers.mjs <folder> <continent>` replaces one continent's beers and photos with a prepared `beers.json` and `images/` folder.

## Scoring

In "Blurred" games, unblurring the photo halves the points for that guess.

Within 15 km is worth the full 5,000 points. Beyond that the score falls off smoothly: for a European beer, about 3,100 points at 300 km and 1,000 at 1,000 km. North America is larger, so it is more forgiving: about 3,600 points at 300 km. See `src/game.ts`.

## Credits

Map: Natural Earth (public domain). Brewery locations: Open Brewery DB (MIT) and GeoNames (CC BY 4.0). Map library: Leaflet. Fonts: Alfa Slab One and Figtree (OFL). Beer names and labels belong to their owners. This is a fan project with no link to the breweries.
