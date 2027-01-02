# Werkafspraken

Losse Android-apps in één huisstijl (Expo, React Native), voor Joey. Code, commits en teksten in het Nederlands. Hoe alles in elkaar zit staat in `README.md`; lees het stuk over de app die je aanpast.

## Beginnen en samenvoegen

- `main` is de hoofdversie. Begin elke klus met `git fetch origin main` en een branch vanaf `origin/main`.
- Loopt je werk langer door, haal `main` dan binnen voor je verdergaat. Anderen werken tegelijk, vooral in `packages/shared`.
- Klaar werk gaat met een pull request naar `main`, met een gewone merge (geen squash, andere branches bouwen op dezelfde commits). Half werk blijft op je branch.
- Zoek eerst in `packages/shared/ui` en `motion.tsx` voor je iets nieuws tekent. Eigen onderdelen mogen, een tweede versie van iets bestaands niet.

## Controleren

- `npm test` en `npm run check` slagen voor elke merge.
- Elke fout die Joey meldt krijgt eerst een test die hem laat zien.
- Niets gaat naar de telefoon zonder proefverslag: README, "Controle voor elke levering". Klik de gewijzigde schermen echt door: leeg, vol en zonder internet.
- Bij een nieuwe app of grote wijziging kijkt een andere Claude dan de bouwer mee.
- Zeg bij elke levering wat niet op een echte telefoon is getest.
- Meldt Joey een fout, kijk dan eerst in het logboek (`get_app_log` van de Thuis-connector). De regel `draait` zegt welke update er liep.

## Leveren

- Alleen JavaScript, tekst of plaatjes: `npm run stuur`. Die weigert als het niet op `main` staat of het verslag ontbreekt.
- Iets diep in Android: `npm run bouw`, daarna `npm run controle -- --bestand <app>`. Verhoog `version` en `versionCode` alleen dan; een update komt alleen aan bij dezelfde `version`.
- Een pakket met Android-code toevoegen betekent dus een nieuw installatiebestand. Kijk eerst of het zonder kan.

## Niet doen

- Sleutels, wachtwoorden of `.env.local` in git: deze repo is openbaar.
- De ondertekensleutel vervangen of weggooien. Met een andere sleutel moet Joey elke app opnieuw installeren.
- Bestellen, betalen of een koppeling verbreken namens Joey.
- Gezondheidsgegevens uit Polsslag in de database of het logboek zetten.
