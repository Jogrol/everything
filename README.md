# Mini apps

Thuis, opgeknipt in losse Android-apps, gebouwd met Expo (React Native). Ze delen één huisstijl en dezelfde gegevens als Thuis.

| App | Map | Pakket | Kleur |
| --- | --- | --- | --- |
| Boodschappen | `apps/boodschappen` | `nl.jogrol.boodschappen` | geel |
| Recepten | `apps/recepten` | `nl.jogrol.recepten` | terracotta, elk recept een eigen lichte kaartkleur |
| Financiën | `apps/financien` | `nl.jogrol.financien` | donkergroen, elke soort kosten een eigen tint |
| Taken | `apps/taken` | `nl.jogrol.taken` | blauw |

## Zo zit het in elkaar

- `apps/<naam>/` is een zelfstandige Expo-app met Expo Router: schermen in `src/app`, onderdelen in `src/components`.
- `packages/shared/` is de gezamenlijke basis:
  - `ui/` huisstijl (letter Geist, lichte grond, witte kaarten, één kleur per app), knoppen, panelen, inlogscherm
  - `lib/` inloggen, gegevens (offline kopie, live meelopen, terugdraaien bij fouten), naar een andere app springen
  - `shopping/`, `recipes/`, `costs/` en `todos/` de regels achter boodschappen, recepten, kosten en taken, dezelfde als in Thuis
  - `plugin/withHomeScreen.js` het snelmenu op het beginscherm en de toestemming om andere mini apps te openen
- Het doel: alles wat je in een app doet, kan een AI-agent ook via de Thuis-connector. Dat klopt voor kosten en recepten; bij boodschappen mist de connector nog naam en aantal wijzigen, "niet bij Jumbo", de volgorde van afdelingen en de bestelling bij Jumbo, en bij taken een stap toevoegen aan een bestaande taak, de volgorde en een verwijderde taak terugzetten. Verandert er iets buiten de app om, dan meldt de app dat met een knop om het terug te zetten (`lib/remote.ts` en `notice.ts` per onderwerp). De app weet niet wie het deed.
- De database is die van Thuis. Deze repo verandert daar niets aan.
- Android deelt geen opslag tussen apps, dus je logt in elke app één keer in met de mail van Supabase.
  - De link in die mail opent de app zelf als `boodschappen://login`, `recepten://login`, `financien://login` en `taken://login` bij *Authentication → URL Configuration → Redirect URLs* staan. Zonder die regels opent de link Thuis.
  - De link kopiëren en in de app plakken werkt altijd, en een code ook als de mail er een bevat (`packages/shared/lib/loginLink.ts`).
- Een recept met `image_url` toont die foto. Zonder foto, of als hij niet laadt, komt er een tekening uit `packages/shared/dishes/`, gekozen in `recipes/art.ts`.

## Werken

```sh
npm install
npm test                 # regels en opslag
npm run check            # typecontrole van alle apps
npm run boodschappen     # of recepten, financien, taken; opent de ontwikkelserver
npm run android -w boodschappen   # bouwt en start op een aangesloten telefoon of emulator
```

Zonder `.env.local` draaien de apps met verzonnen voorbeelden. Voor echte gegevens: kopieer in elke app `.env.example` naar `.env.local` en vul de waarden van Thuis in.

De map `android/` wordt door Expo gemaakt en staat niet in git. Pas instellingen aan in `app.json` of de plugin, nooit in die map.

## Op je telefoon zetten

Met een Expo-account, per app:

```sh
cd apps/boodschappen
npx eas-cli@latest init
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value … --environment preview --visibility plaintext
npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value … --environment preview --visibility plaintext
npx eas-cli@latest build -p android --profile telefoon
```

Aan het eind krijg je een link om de app te installeren. Android neemt een update alleen aan als die met dezelfde sleutel is ondertekend als de vorige versie. Verhoog bij een update `versionCode` in `app.json`.

Zonder Expo-account kan het ook op je eigen computer, met Android Studio: `npx expo run:android --variant release`. Heb je alleen `.env.local` gewijzigd, gooi dan eerst `android/app/build/generated/assets` weg, anders blijven de oude waarden staan.

## Een app erbij

1. Maak `apps/<naam>/` naar het voorbeeld van een bestaande app en zet hem in `packages/shared/lib/apps.ts`.
2. Zet zijn pakketnaam bij `opens` in de `app.json` van elke app die ernaartoe springt.
3. Balk onderin: links een hulpmiddel van de app, midden de meest gebruikte actie, rechts een andere app in zijn eigen kleur.
