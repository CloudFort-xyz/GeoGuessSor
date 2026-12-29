# GeoGuessSör

See a beer, guess on a map of Europe where it was brewed. Play alone, or pass one device around with 2 to 4 players ("hot seat"). It installs as an app and works offline.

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
  "difficulty": "easy",
  "note": "Shown after the guess.",
  "photo": { "file": "carlsberg.jpg", "credit": "Name", "licence": "CC BY-SA 4.0", "source": "https://…" },
  "locations": [{ "lat": 55.67594, "lon": 12.56553, "town": "Copenhagen" }]
}
```

- `locations` lists every accepted answer, the original home first. A guess is scored against the closest one.
- `photo` is optional. The file goes in `public/photos/`. Beers without a photo get a drawn bottle.

## Scoring

Within 15 km is worth the full 5,000 points. Beyond that the score falls off smoothly: about 3,100 points at 300 km and 1,000 at 1,000 km. See `src/game.ts`.

## Credits

Map: Natural Earth (public domain). Brewery locations: Open Brewery DB (MIT) and GeoNames (CC BY 4.0). Map library: Leaflet. Fonts: Alfa Slab One and Figtree (OFL). Beer names and labels belong to their owners. This is a fan project with no link to the breweries.
