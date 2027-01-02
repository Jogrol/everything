# Mini apps

`main` is de hoofdversie. Hoe we werken staat in [CLAUDE.md](CLAUDE.md).

Thuis, opgeknipt in losse Android-apps, gebouwd met Expo (React Native). Ze delen één huisstijl en dezelfde gegevens als Thuis.

| App | Map | Pakket | Kleur |
| --- | --- | --- | --- |
| Boodschappen | `apps/boodschappen` | `nl.jogrol.boodschappen` | geel |
| Recepten | `apps/recepten` | `nl.jogrol.recepten` | terracotta, elk recept een eigen lichte kaartkleur |
| Financiën | `apps/financien` | `nl.jogrol.financien` | donkergroen, elke soort kosten een eigen tint |
| Taken | `apps/taken` | `nl.jogrol.taken` | blauw |
| Babyfoon | `apps/babyfoon` | `nl.jogrol.babyfoon` | aubergine |
| Muziek | `apps/muziek` | `nl.jogrol.muziek` | zwart, de draaitafel kleurt mee met de hoes |
| Doek | `apps/doek` | `nl.jogrol.doek` | bijna zwart met gordijnroze |
| Polsslag | `apps/polsslag` | `nl.jogrol.polsslag` | petrol |
| Podcasts | `apps/podcasts` | `nl.jogrol.podcasts` | pistache, de speler kleurt mee met de podcast |
| Agenda | `apps/agenda` | `nl.jogrol.agenda` | lichtblauw |
| Landjepik | `apps/landjepik` | `nl.jogrol.landjepik` | lichtblauw, elk veroverd stuk een eigen lichte tint |

## Zo zit het in elkaar

- `apps/<naam>/` is een zelfstandige Expo-app met Expo Router: schermen in `src/app`, onderdelen in `src/components`.
- `packages/shared/` is de gezamenlijke basis:
  - `ui/` huisstijl (letter Geist, lichte grond, witte kaarten, één kleur per app), knoppen, panelen, inlogscherm
  - `lib/` inloggen, gegevens (offline kopie, live meelopen; zonder bereik blijven wijzigingen staan en gaan later in volgorde mee (`outbox.ts`), alleen bij een weigering gaan ze terug), naar een andere app springen
  - `shopping/`, `recipes/`, `costs/` en `todos/` de regels achter boodschappen, recepten, kosten en taken, dezelfde als in Thuis
  - `app.js` de instellingen die elke app deelt; een app vult in `app.config.js` alleen zijn eigen naam, kleur en versie in
  - `plugin/withHomeScreen.js` het snelmenu op het beginscherm en de toestemming om andere mini apps te openen
- `packages/samen/` is het stukje Android dat de apps delen: de login, plaatjes voor widgets en meteen bewaren wat je in een widget aantikt. Verandert daar iets in `android/`, dan is er van elke app een nieuw installatiebestand nodig.
- Het doel: alles wat je in een app doet, kan een AI-agent ook via de Thuis-connector. Alleen het vullen van het Jumbo-mandje kan nog niet via de connector. Verandert er iets buiten de app om, dan meldt de app dat met een knop om het terug te zetten (`lib/remote.ts` en `notice.ts` per onderwerp). De app weet niet wie het deed.
- Claude weet wat "dit" is: elke app zet in Thuis welk scherm en welk recept, welke taak, boodschap of kostenpost open staat (`lib/viewing.ts`, in een scherm: `useViewing`). De connector leest dat met `get_open_screen`. Uitzetten kan per app onder *Claude in deze app*. Zonder migratie `0008` in Thuis gebeurt er niets.
- Claude bedient elke app via één lijst per app: `acties.ts`, met `defineAction` uit `packages/shared/agent/define.ts`. Per actie een naam, uitleg, velden en een functie, dezelfde die de knop aanroept. Geef de lijst aan `AppRoot` (`actions`) of `useClaudeLine`. De app zet hem bij je account neer, de connector in Thuis maakt er vanzelf tools van (`muziek_speel`), en de open app voert de opdracht uit met een melding en een weg terug. De connector hoeft voor een nieuwe app of actie niet aangepast te worden. Nodig: migratie `0010` in Thuis en een account in de app. Regel: geen knop zonder actie. Hulp bij het schrijven: `agent/find.ts` (iets op naam vinden), `agent/screen.ts` (naar een scherm gaan) en `agent/data.ts` (verse gegevens van het huishouden). Wat Claude in de gegevens zelf verandert (lijst, recepten, taken, kosten) loopt via de gewone tools van Thuis; `acties.ts` is voor wat je ziet en opent, en voor wat alleen de app kan, zoals het Jumbo-mandje. Gevoelige gegevens: zet `live: true` op de actie, dan gaat het antwoord rechtstreeks naar de connector en komt het niet in de database, en roep `offAtFirst()` aan zodat de gebruiker het zelf aanzet (zie Polsslag).
- Het Jumbo-mandje (`apps/boodschappen/src/jumbo/`) werkt met de site van Jumbo in de app zelf: je logt daar één keer in, daarna zoekt en vult `page.ts` het mandje met de verzoeken die de site ook gebruikt. Weigert Jumbo zo'n verzoek, dan opent de app `/mandje?add=…` en legt de site het er zelf in. De regels staan in `packages/shared/shopping/basket.ts`. Welk product bij een boodschap hoort bepaalt `rank.ts` ernaast: wat je zelf koos gaat voor, dan wat je eerder bij Jumbo kocht, en anders telt naam, afdeling en hoeveelheid. Kiest de app verkeerd, zet dat geval dan eerst in `tests/rank.test.ts`. Dit is geen officiële koppeling: wijzigt Jumbo de site, kijk dan eerst in `page.ts`. Wat erin ligt onthoudt de telefoon, niet Thuis, dus een AI-agent kan het mandje nog niet vullen.
- De database is die van Thuis. Deze repo verandert daar niets aan.
- Je logt één keer in, met de mail van Supabase. Recepten, Boodschappen, Taken en Financiën delen die login (`packages/samen` en `lib/oneLogin.ts`). Muziek neemt hem over, zodat Claude die app kan bedienen, maar werkt ook zonder: elke app bewaart een exemplaar en kijkt voor het vernieuwen of een andere app een nieuwer heeft. Alleen apps met dezelfde handtekening kunnen erbij. Uitloggen geldt ook voor allemaal.
  - De link in die mail opent de app zelf als `boodschappen://login`, `recepten://login`, `financien://login` en `taken://login` bij *Authentication → URL Configuration → Redirect URLs* staan. Zonder die regels opent de link Thuis.
  - De link kopiëren en in de app plakken werkt altijd, en een code ook als de mail er een bevat (`packages/shared/lib/loginLink.ts`).
- Ontdek in Recepten (`apps/recepten/src/discover`) haalt één keer per dag bij drie sites twee recepten op (om de beurt, de eerste keer bij allemaal), op de telefoon zelf en zonder server. `sites.ts` zegt waar: alleen sites die dat toelaten. Sites die het blokkeren of verbieden staan in `ELSEWHERE` en worden alleen geopend, nooit opgehaald. `packages/shared/recipes/page.ts` leest het recept uit een pagina (schema.org). Delen vanuit een browser komt binnen via `plugin/withShare.js`, als link naar `/ontdek?deel=…`.
- Een recept met `image_url` toont die foto. Zonder foto, of als hij niet laadt, komt er een tekening uit `packages/shared/dishes/`, gekozen in `recipes/art.ts`.

## Beweging

Alles wat beweegt staat in `packages/shared/ui/motion.tsx`: vaste tijden en veren, de overgangen tussen schermen (`screens`), indrukken (`Tap`), verschijnen (`Appear`) en opschuiven (`shift`). Geen eigen tijden per app, en geen `entering` van Reanimated.

Iets openen groeit altijd uit wat je aantikt, en krimpt daar weer in terug. Dat zit in `packages/shared/ui/Opening.tsx`:

1. Op de kaart: `const { ref, part, from } = useOrigin(32)`. Geef `ref` aan de kaart, `ref={part('titel', { size: 20 })}` aan een `View collapsable={false}` om alles wat meereist, en open met `onPress={() => from(() => router.push(…))}`.
2. In `_layout.tsx`: `options={screens.opens}` bij dat scherm.
3. In het scherm: `const { close, opening } = useOpening(() => router.back())`, met `opening` op `<Screen>`. Gebruik `close` voor elke terugknop, anders klapt het scherm niet dicht. De terugknop van de telefoon en omlaag vegen gaan vanzelf goed.
4. Wat ook op de kaart stond zet je in `<Shared name="titel" size={34}>`. Een foto krijgt `crop`, een lijn of grafiek `stretch`. De kaart zelf heet `kaart`.
5. Wat erbij komt zet je in `<Arrive n={1}>`, op volgorde. Scrollt het scherm, gebruik dan `PullScroll` of `PullList`, anders werkt omlaag vegen niet.

Open je een scherm zonder kaart, zoals via Claude of een link, dan komt het van onderen op. Kun je in het scherm verder bladeren, zoals bij een dag in Agenda, geef dan `same` mee: staat er iets anders dan op de kaart, dan zakt het weg in plaats van in de verkeerde kaart te krimpen. Een scherm dat uit de zwevende balk groeit (de speler) neemt `useOrigin(…, { solid: true })` en `useOpening(…, { over: true })`.

Een `Sheet` groeit vanzelf uit de zwarte knop met een plus die hem opent, en komt anders van onderen. Binnen een `useAnimatedStyle` roep je nooit een gewone functie aan: dat werkt in de browser en laat de app op Android stoppen (`tests/worklets.test.ts` bewaakt dat).

De zwevende balk onderin lijkt op elk scherm dezelfde te blijven. Geef hem aan `Screen` met `bar`; opkomen en wegzakken gaat vanzelf. In `packages/shared/ui/Bar.tsx` staan de onderdelen: `BarTabs` voor hoofdschermen naast elkaar, `BarRound` voor een knop waarvan de tekening per scherm wisselt, `BarPart` voor een knop die er niet altijd is, en `FloatingBar` voor een balk die in de schil boven alle schermen ligt, zoals in Muziek.

## Werken

```sh
npm install
npm test                 # regels en opslag
npm run check            # typecontrole van alle apps
npm run boodschappen     # of recepten, financien, taken, babyfoon, muziek, polsslag, agenda, doek, podcasts, landjepik; opent de ontwikkelserver
npm run android -w boodschappen   # bouwt en start op een aangesloten telefoon of emulator
```

Zonder `.env.local` draaien de apps met verzonnen voorbeelden (Babyfoon niet, die heeft altijd de tussenserver nodig). Voor echte gegevens: kopieer in elke app `.env.example` naar `.env.local` en vul de waarden van Thuis in.

De map `android/` wordt door Expo gemaakt en staat niet in git. Pas instellingen aan in `app.config.js`, in `packages/shared/app.js` (wat voor elke app geldt) of in de plugin, nooit in die map.

## Live proberen op een echte telefoon

De proefversie staat met een eigen icoon ("Muziek proef") naast de gewone app. De code komt rechtstreeks van je computer, dus een wijziging zie je meteen, zonder installatiebestand.

1. Eén keer: koppel de telefoon met `adb pair` (Opties voor ontwikkelaars, Draadloze foutopsporing) en zet `muziek-proef.apk` in de map `installatie`. Dat bestand maakt `npm run bouw -- --proef muziek`.
2. `npm run live -- muziek`. Installeert de proefversie als die ontbreekt, opent hem en start de ontwikkelserver. Met `--opnieuw` zet hij het bestand er nog eens op.

De proefversie moet alleen opnieuw gebouwd worden als er iets diep in Android verandert. Hij heeft dezelfde handtekening als de gewone apps en neemt dus de login van Thuis over. Een echt installatiebestand zet je erop met `adb install -r bestand.apk`; je gegevens blijven staan.

## Controle voor elke levering

Niets gaat naar de telefoon zonder proefverslag. Zet de wijziging in git, loop de stappen na en schrijf op wat je zag:

```sh
npm run verslag -- muziek --schermen "platenbak: leeg, vol en zonder internet, naast het ontwerp gelegd" \
  --koppeling "Spotify op de telefoon: afspelen en Sonos" --nagekeken "klein" --niet "lang achter elkaar luisteren"
```

- `schermen`: welke gewijzigde schermen je hebt doorgeklikt, en in welke staat.
- `koppeling`: wat je met de echte dienst probeerde, of `geen` als de wijziging die niet raakt.
- `nagekeken`: wie met frisse blik meekeek, of `klein`. Bij een nieuwe app of grote wijziging kijkt een andere Claude dan de bouwer.
- `niet`: wat niet op een echte telefoon is getest. Dit hoort ook in het bericht bij de levering.
- `bestand`: alleen bij een installatiebestand. Hoe het over de vorige versie heen installeerde, opende en de login hield.

De opdracht draait eerst types en tests en bewaart het verslag in `proefverslagen/`. Het geldt voor precies die code: verandert de app of `packages/`, dan is een nieuw verslag nodig. `npm run stuur` weigert zonder geldig verslag. Voor een installatiebestand kijk je met `npm run controle -- --bestand muziek` of het de deur uit mag.

## Op je telefoon zetten

Apps halen hun updates zelf op bij [Expo](https://expo.dev/accounts/jogrol), elk uit een eigen project. Installeren met de hand hoeft alleen als er iets diep in Android verandert.

**Een update sturen**, voor alles wat in JavaScript, teksten, kleuren of plaatjes zit:

```sh
npx eas-cli@latest login             # één keer per computer; met --device keur je het goed op je telefoon
npm run stuur -- taken "Kalender begint op maandag"    # of meer namen, of: alle
```

De opdracht stuurt alleen wat op `main` staat. Hij controleert eerst het proefverslag, types en tests, en weigert als de wijziging niet bij de geïnstalleerde app past. Met `--proef` kijkt hij alleen. De app haalt de update op bij het openen en gebruikt hem vanaf de volgende start, of als je na een half uur terugkomt (`packages/shared/lib/updates.ts`). Welke versie draait, staat onder *Claude in deze app*. Een verkeerde update draai je terug met `npx eas-cli@latest update:rollback` in de map van de app.

**Een installatiebestand maken**, bij een nieuwe app, een ander icoon, een nieuw pakket met Android-code of een nieuwe versie van Expo:

1. Verhoog `version` en `versionCode` in `app.config.js`. Updates komen alleen aan bij dezelfde `version`.
2. `npm run bouw -- taken`. Nodig: JDK 17, de Android SDK (`ANDROID_HOME`) en de map met de vaste sleutel (`SLEUTELMAP`). Met een andere sleutel weigert Android het bestand.
3. Zet `installatie.json` mee in git. Daarin staat waar `npm run stuur` op vergelijkt.

De waarden voor `.env.local` staan ook in Expo: `npx eas-cli@latest env:pull --environment preview --path .env.local` in de map van de app.

## Widgets

Een widget staat op drie plekken:

1. In `app.config.js` bij `widgets`: de naam en de maat in vakjes. Een nieuwe widget vraagt om een nieuw installatiebestand.
2. In `packages/samen/widgets/`: de vormen, `Lijst` (drie regels om af te vinken), `Strook` (één regel met een plus) en `Beeld` (een tekening). Android draait die los van de app, dus een vorm gebruikt niets van buiten zijn eigen functie. Aanpassen kan met een gewone update.
3. In `src/widgets.ts` van de app: wat erin staat. `feedWidgets` tekent opnieuw als de gegevens veranderen, ongeveer elk half uur op de achtergrond, en meteen na een tik. Wat je aantikt blijft staan tot het is bewaard, ook zonder bereik.

De app laadt `src/widgets.ts` vanuit `index.ts`, want Android start hem soms zonder scherm. Lettertypen werken niet in een widget; cijfers in Geist maak je met `drawing` (`lib/widget.ts`).

## Babyfoon

Staat los van Thuis: geen inlog en geen database. Eén app op twee telefoons, één bij de baby en één bij jou.

- **Koppelen** gaat één keer, met een code van zes cijfers. Alleen de eerste twee gaan naar de server, als kamernummer. De rest dient voor een sleuteluitwisseling (CPace), dus wie meeluistert op de server kan de code niet raden en niet tussen de telefoons gaan zitten.
- **Geluid en beeld** gaan versleuteld van telefoon naar telefoon (WebRTC). Lukt dat niet rechtstreeks, dan geeft Cloudflare de versleutelde stroom door zonder hem te kunnen openen. De camera staat alleen aan zolang iemand kijkt.
- **Wegvallen** hoor je: na 15 seconden zonder hartslag gaat het alarm af. Valt de app zelf stil, dan doet de wekker in `modules/toestel` dat na 22 seconden.
- `src/lijn/` is de verbinding, `modules/toestel/` de Android-dienst die met het scherm uit doorloopt. Op het web vervangt `toestel.web.ts` die, zodat je met twee browsers kunt testen.

De tussenserver staat in `server/babyfoon` (Cloudflare Worker, eigen `npm install`):

```sh
cd server/babyfoon
cp .dev.vars.example .dev.vars && npx wrangler dev   # op je eigen computer
npx wrangler deploy                                  # naar Cloudflare
npx wrangler secret put LIJN_SLEUTEL                 # zelfbedacht, lang; ook in de app
npx wrangler secret put TURN_ID                      # van een TURN-sleutel onder Realtime in Cloudflare
npx wrangler secret put TURN_TOKEN
```

Zet daarna het adres en `LIJN_SLEUTEL` in `apps/babyfoon/.env.local`, zie `.env.example`. Zonder TURN-sleutel werkt het alleen als de telefoons elkaar rechtstreeks kunnen bereiken, zoals op dezelfde wifi.

Nog niet: een iPhone-versie (daarvoor moet `modules/toestel` ook in Swift) en instellingen wijzigen via de Thuis-connector.

Claude kan alleen de instellingen op de telefoon van de ouder lezen en wijzigen. Aanzetten, stoppen, dempen, meekijken en koppelen zitten bewust niet in `src/acties.ts`, en de telefoon bij de baby luistert nooit naar opdrachten.

## Muziek

Een eigen draaitafel boven op Spotify. Spotify speelt het geluid, deze app is het scherm. Staat los van Thuis.

- **Spotify loopt achter**: na een opdracht meldt Spotify nog seconden de oude stand. `speler.ts` houdt daarom tot tien seconden vast aan wat je koos (`verwacht`). Wat er gebeurt staat in het logboek: Uit je Spotify, Deel logboek.
- **De platenbak** is de startpagina: tien albums uit je likes (bewaarde albums, en albums waar je een nummer van bewaarde), elke dag om 6:00 en 18:00 andere. De regels staan in `src/muziek/tien.ts`, het ophalen in `src/spotify/tien.ts`. Lijsten, albums, artiesten en nummers zitten een tik verder in `/bibliotheek`.
- **Ontdek** toont twintig albums van buiten je eigen kast. De telefoon leest zelf de openbare feeds van 3voor12, Pitchfork, The Guardian, Stereogum, The Quietus, Bandcamp Daily, Written in Music en Aquarium Drunkard (`src/muziek/recensies.ts`), kijkt welke artiesten uit je likes in een stuk genoemd worden (`src/muziek/ontdek.ts`) en zoekt het album op bij Spotify (`src/spotify/ontdek.ts`). Oude albums komen uit terugblikken van die sites en uit `klassiekers.ts`. Om de twee dagen komen er zeven bij, bij het openen van de app. Je likes verlaten de telefoon niet. Bij elk album staat een link naar de recensies; oude albums krijgen er het artikel op Wikipedia bij, en is er niets, dan een zoekopdracht (`src/muziek/artikel.ts`). Hoeveel elke site gaf staat in het logboek (`ontdek bronnen`); valt er een uit, dan gaat de rest door.
- **De plaat is de nummerlijst**: elke band is een nummer, zo breed als het lang is. De arm verzetten is spoelen. Een album heeft kanten, een afspeellijst wordt in kanten van vijf geknipt, een los nummer is een single. De rekenregels staan in `src/muziek/`.
- **Op tafel** (`src/components/OpTafel.tsx`): liggend is het hele scherm een witte platenspeler. Een telefoon die plat ligt draait zijn beeld niet vanzelf, dus de knop *Leg op tafel* draait het in de app een kwart. Het scherm blijft aan zolang de plaat speelt.
- **Bibliotheek en bediening** gaan via de Web API (`src/spotify/`). `speler.ts` laat elke tik meteen zien en kijkt daarna bij Spotify of het klopt: elke vijf seconden, en alleen als de app voor staat.
- **Geluid op deze telefoon**: staat Spotify nergens aan, dan maakt `modules/spotifylokaal` de Spotify-app wakker met de App Remote SDK van Spotify. Die moet dus geïnstalleerd zijn, en je hebt Premium nodig.
- **Speakers als Sonos** laat Spotify niet via de Web API bedienen (403, `is_restricted`). Opdrachten gaan dan via de Spotify-app op de telefoon; lukt dat ook niet, dan kun je het geluid naar de telefoon halen.
- **Hoezen** blijven heel, stil en zonder iets eroverheen, en er staat overal een weg terug naar Spotify. Dat zijn hun regels; alleen de getekende plaat draait.
- **Ontkoppelen** kan onderaan de bibliotheek en wist alles wat de app van Spotify onthield.
- **Claude** bedient de app met de acties in `src/claude/acties.ts`. Is de app dicht, dan kan Claude via de eigen Spotify-connector spelen; open je de app, dan ligt die plaat erop.

Eénmalig een eigen app aanmaken op [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard), met Web API en Android aan:

- Redirect URI `muziek://login`, en `muziekproef://login` voor de proefversie
- Android-pakket `nl.jogrol.muziek`, en `nl.jogrol.muziek.proef` voor de proefversie, met de SHA1 van de sleutel waarmee je ondertekent (`keytool -list -v -keystore …`)

Zet de Client ID in `apps/muziek/.env.local`, zie `.env.example`. Het Client Secret is niet nodig en hoort nergens in deze repo. Zonder Client ID draait de app met verzonnen platen en zonder geluid.

## Polsslag

Alles wat je Garmin-horloge meet, in één app. Staat los van Thuis.

- **De weg**: horloge, Garmin Connect op de telefoon, Garmins server, Polsslag. Connect blijft dus geïnstalleerd, maar je hoeft het niet te openen. Het is nooit live: het horloge geeft af en toe door.
- **De koppeling** is Garmins [Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api): officieel, alleen lezen, alleen je eigen gegevens. Je plakt de sleutel één keer in de app en die bewaart hem versleuteld. Hij hoort nooit in deze repo. Een sleutel werkt hoogstens een jaar; daarna vraagt de app om een nieuwe en blijven je gegevens staan.
- **Ophalen** (`src/garmin/sync.ts`): eerst vandaag, dan de laatste week, dan jaar voor jaar de geschiedenis. Bij openen, elke vijf minuten zolang de app open is, en als Android het toelaat af en toe op de achtergrond.
- **Lezen** (`lees.ts`, `fit.ts`): Garmin beschrijft de velden maar niet welke er altijd zijn, dus wat ontbreekt valt weg. Route, tempo en hoogte komen uit het bestand van het horloge (FIT). Klopt er iets niet, kijk dan in *Deel logboek* achter het horlogeknopje: daar staat de vorm van de antwoorden in, zonder je gegevens.
- **Wat Garmin niet geeft**: wanneer je in welke slaapfase zat (alleen hoelang), stappen per uur, trainingsstatus en accu. De app toont dat daarom niet.
- **In de browser** draait `nep.ts`, een nagemaakte Garmin met verzonnen gegevens. Elke sleutel werkt, behalve `fout` en `offline`. De tests gebruiken dezelfde.
- **Nog niet**: Claude kan deze gegevens niet lezen. Ze staan alleen op de telefoon, want wat in Thuis staat ziet het hele huishouden.
- **Claude** leest alleen mee als je dat in de app aanzet (Verloop, "Claude in deze app"), en alleen terwijl de app open is. Ontkoppelen en de sleutel blijven bij jou.

## Doek

Ontdekken wat er te doen is: veeg door trailers, cabaret en concerten. Zonder inlog te gebruiken; de login van Thuis wordt overgenomen zodat Claude hem kan bedienen.

- De telefoon haalt alles zelf op (`src/stand.ts`): trailers hooguit elke drie uur, elk theater één keer per dag. Alles staat alleen op de telefoon, er is geen server. De feeds van YouTube geven soms uren 503; daarom begint een nieuwe installatie met `src/voorraad.json`. Ververs die af en toe met `npm run trailers`.
- In Ontdekken vult een trailer het hele scherm met drie beelden uit de film (`components/Scenes.tsx`), niet met de film zelf. YouTube staat dat niet toe: er mag niets op de speler liggen, vegen of tikken op de speler mag niets anders doen, en vanzelf spelen mag alleen als meer dan de helft ervan te zien is ([regels](https://developers.google.com/youtube/terms/required-minimum-functionality)).
- Een tik opent de trailer liggend (`app/film.tsx`), met geluid. De sluitknop ligt daarom naast de speler. De speler stuurt de pakketnaam mee als Referer, dat eist YouTube ook.
- Zet in agenda schrijft in de agenda van de telefoon, bij voorkeur die van Google (`src/agenda.ts`). De theaters geven geen eindtijd, daarom rekent hij twee uur.
- In de browser uitproberen: `npm run doek` en daarnaast `node scripts/doorgeef.mjs`. Theaters en YouTube staan rechtstreeks ophalen vanuit een webpagina niet toe; op de telefoon speelt dat niet.
- Nog niet erin: bioscooptijden, premièredata en Spotify.

## Uitagenda

`packages/shared/uit/` leest cabaret van de Verkadefabriek, Theater aan de Parade en Carré, en concerten van Paradiso, Melkweg, Ziggo Dome, AFAS Live (Amsterdam), EKKO, De Helling (Utrecht) en Willem Twee (Den Bosch, met De Toonzaal en de concerten in Theater aan de Parade), zonder AI en hooguit één keer per dag per theater. De app Doek gebruikt dit.

- `npm run uit` haalt alles op en schrijft `.uit/agenda.json`. Dat bestand hoort niet in git: het is informatie van de theaters, voor eigen gebruik.
- Een theater erbij is een blokje in `bronnen.ts`. Lukt het lezen van een theater niet, dan blijft zijn vorige lijst staan (`agenda.ts`).
- Paradiso toont op zijn voorpagina alleen de komende twee weken en wat net bekend is. Wat Doek daar eerder las blijft daarom staan tot het geweest is (`vultAan`).
- AFAS Live en EKKO zetten tijd en foto op een losse pagina per concert. Die leest Doek één keer. Noemt AFAS Live nog geen tijd, dan heeft `start` alleen een dag en komt het concert als hele dag in de agenda.
- De foto's van de Ziggo Dome hebben een adres dat na twee dagen verloopt, daarom gebruikt Doek een beeld uit hun YouTube-video.
- TivoliVredenburg weert automatische bezoekers. Omzeil dat niet. Zijn concerten komen van de Discovery API van Ticketmaster, dus alleen wat daar te koop is. De sleutel heet `EXPO_PUBLIC_TICKETMASTER_KEY` en staat bij Expo, project doek, omgeving preview. `npm run stuur` neemt hem mee; zonder sleutel ontbreekt Tivoli.
- `npm run trailers` leest de openbare feeds van tien YouTube-kanalen (`trailers.ts`) naar `.uit/trailers.json`. Een feed geeft de nieuwste vijftien video's; oudere blijven bewaard, dus de voorraad groeit. Geen sleutel nodig.
- De code werkt ook op de telefoon, dus de app kan zelf elke dag kijken en er is geen server nodig.
- De Kleine Komedie en het Parktheater weren automatische bezoekers. Omzeil dat niet.
- Dit zijn geen officiële koppelingen. Meldt een bron dat de site veranderd is, pas dan `bronnen.ts` aan en zet het geval in `tests/uit.test.ts`.

## Podcasts

Een eigen speler op de open adressen (RSS) van podcasts. Wat alleen in Spotify staat, kan hier niet. Staat los van Thuis, op het uitschrijven na.

- **Zoeken** gaat via Apple (`src/feed/apple.ts`), zonder sleutel. Je kunt ook het adres van een feed plakken. Een feed is soms 8 MB: `src/feed/lees.ts` leest hem zonder XML-boom.
- **Het geluid** zit in `modules/afspeler` (Media3): speelt door met het scherm uit, slaat stiltes over en onthoudt zelf waar je was, ook als Android de app stopt. `src/speler.ts` is de baas over rij, slaaptimer en Sonos en haalt bij het openen de stand van de speler op (`bij`).
- **Tekst** levert een maker soms mee (`src/feed/tekst.ts` leest SRT, VTT en JSON). Reclame schuift de tekst op; de app schat hoeveel, en anders zet je hem gelijk door de zin aan te tikken die je hoort.
- **Zonder tekst** schrijft de functie in `server/podcasts` hem op aanvraag uit. Dat kost geld per aflevering en gebeurt dus nooit vanzelf. Claude kan ook zelf samenvatten, met `lees_tekst` en `zet_samenvatting`.
- **Sonos** (`src/sonos/`) gaat rechtstreeks over je wifi, niet via een officiële koppeling. In de Sonos-app moet UPnP aan staan, onder Account, Privacy en beveiliging. De telefoon geeft de volgende aflevering vooraf door, zodat hij ook dicht doorspeelt.
- **De balk onderin** (`src/components/Onderbalk.tsx`) ligt één keer in de schil: op het begin met zoeken en afspelen, tijdens het bladeren met wat er speelt. De speler, meelezen en panelen hebben hun eigen bediening, daar zakt hij weg.
- **Overnemen uit Spotify** is eenmalig en leest alleen welke podcasts je volgt. Zet `podcasts://login` als Redirect URI bij de Spotify-app van Muziek.
- **In de browser** mag je feeds niet rechtstreeks lezen: draai `node scripts/doorgeef-podcasts.mjs` ernaast. Die heeft ook een verzonnen podcast met geluid, hoofdstukken en tekst op `http://localhost:8098/proef/feed.xml`.

## Agenda

Je Google Agenda en je werkagenda uit Outlook in één app. Geen eigen login en geen server: de app leest en schrijft in de agenda-opslag van Android, en Google en Outlook houden die zelf bij.

- **Google** heen en terug: wat je hier toevoegt of wijzigt, brengt Google naar je account. Google Agenda moet op de telefoon staan, met *Instellingen, Algemeen, Google Agenda-gegevens delen met andere apps* aan.
- **Outlook** alleen lezen. Het verschijnt zodra in de Outlook-app bij het werkaccount *Agenda's synchroniseren* aan staat. De app schrijft alleen in agenda's van Google (`schrijfbaar` in `dag.ts`), ook als Android meer toestaat.
- **`modules/telefoonagenda`** is het stukje Android, `src/agenda/telefoon.ts` de ingang ervan. In de browser en in de tests vervangt `nep.ts` die, met verzonnen afspraken. `?toegang`, `?dicht` en `?leeg` achter het adres tonen de andere beginschermen.
- **De lijst** toont de hele week of maand (`periode` in `dag.ts`), met wat voorbij is opgevouwen onderaan. Tik op een dag en die klapt open als eigen scherm (`app/dag.tsx`), met de vrije tijd ertussen; terug of omlaag vegen brengt je in de week of maand. Welke dag open staat, zegt `eenDag` in `blad.ts`, zodat Claude hem ook kan openen. Vegen gaat naar de volgende week, maand of dag, net wat er staat.
- **Een reeks** wijzig je voor deze keer, deze en alles erna, of alle keren (`bewerk.ts`). Een reeks die op meer dagen valt kan niet in zijn geheel naar een andere dag. De regels staan in `regel.ts`.
- **Verwijderen** gebeurt pas als de melding met *Zet terug* weg is of je de app verlaat. Zo komt een afspraak met gasten heel terug.
- **Claude** bedient de app met `src/acties.ts`, als je in een van de Thuis-apps bent ingelogd. Claude ziet alleen agenda's die in de app aan staan. Een wijziging die klaarlag terwijl de app dicht was, voert de app niet alsnog uit: Claude doet dat dan zelf via Google.
- **Nog niet**: sporten uit Polsslag. Die staan alleen in Polsslag en zijn daar nog niet te lezen voor andere apps.

## Landjepik

Een spel in de stijl van Xonix: trek een lijn door het water, sluit een stuk af en blijf uit de buurt van de ballen. Bij 75% heb je het level gehaald.

- **De regels** staan zonder scherm in `src/spel/regels.ts`, in vakjes en seconden. Hoe moeilijk een level is, bepaalt het begin van `maakSpel`.
- **Het scherm** (`Bord.tsx`) leest de regels elk beeld. Ballen, speler en lijn bewegen via gedeelde waarden zonder dat React opnieuw tekent; het land wordt alleen opnieuw getekend als er een stuk bij komt.
- **Bewaren**: je verste level en de instellingen staan alleen op de telefoon. Een spel dat loopt, is weg als Android de app afsluit.
- **Claude** kan een level klaarzetten, pauzeren, stoppen, instellingen wijzigen en opnieuw beginnen (`src/claude/acties.ts`). Sturen kan alleen jij: dat vraagt reacties binnen een fractie van een seconde. De app heeft geen inlogscherm en neemt de login over van een andere app op de telefoon.

## Een app erbij

```sh
npm run nieuw -- fietsen --naam Fietsen --kleur '#9CC3DC' --icoon klok
npm install && npm run fietsen
```

Dat maakt de app met icoon, kleuren, inlog, balk, een leeg eerste scherm en updates, en zet hem bij de andere apps. Met `--los` komt hij zonder inlog van Thuis. Daarna nog met de hand:

1. Een project in Expo (`eas init` in een lege map) en het nummer bij `project` in `app.config.js`.
2. `<naam>://login` bij de Redirect URLs van Supabase, als de app inlogt.
3. Zijn pakketnaam bij `opens` in de `app.config.js` van elke app die ernaartoe springt.
4. Balk onderin: links een hulpmiddel van de app, midden de meest gebruikte actie, rechts een andere app in zijn eigen kleur.
