# Mini apps

Thuis, opgeknipt in losse apps voor het beginscherm van Android. Ze delen één huisstijl, één login en dezelfde gegevens als Thuis.

| App | Pad | Kleur |
| --- | --- | --- |
| Boodschappen | `/boodschappen/` | geel |
| Recepten | `/recepten/` | tomaatrood, elk recept een eigen kaartkleur |

## Zo zit het in elkaar

- `apps/<naam>/` is een zelfstandige PWA met eigen manifest, icoon en service worker. `apps.ts` beschrijft ze.
- `shared/` is de gezamenlijke basis: huisstijl, componenten, inloggen, gegevens, boodschappen- en receptenlogica.
- Alles draait op één adres. Daardoor geldt één keer inloggen voor elke app, en delen ze de offline kopie van de gegevens.
- De database is die van Thuis. Deze repo verandert daar niets aan; tabellen en regels staan in de Thuis-repo.
- Een recept met `image_url` toont die foto. Zonder foto, of als hij niet laadt, komt er een tekening uit `shared/dishes/`, gekozen in `shared/recipes/art.ts`.

## Werken

```sh
npm install
npm run dev:boodschappen   # of dev:recepten
npm test
npm run build && npm run preview
```

Zonder `.env` draaien de apps met verzonnen voorbeelden die alleen in je browser staan. Kopieer `.env.example` naar `.env` met de waarden van Thuis om met echte gegevens te werken.

## Online zetten

1. Maak in Netlify een nieuwe site van deze repo. `netlify.toml` regelt de rest.
2. Zet `VITE_SUPABASE_URL` en `VITE_SUPABASE_ANON_KEY` bij de environment variables, met dezelfde waarden als bij Thuis.
3. Open de site op je telefoon in Chrome en zet elke app via het menu op je beginscherm.

## Een app erbij

1. Voeg hem toe aan `apps.ts` en maak `apps/<naam>/` met `index.html`, `src/` en iconen in `public/`.
2. Zet hem in het `build`-script, in de redirects van `netlify.toml` en op `start/index.html`.
3. Balk onderin: links een hulpmiddel van de app, midden de meest gebruikte actie, rechts een andere app in zijn eigen kleur.
