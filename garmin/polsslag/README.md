# Polsslag op het horloge

App voor de Garmin Forerunner 255 Music (Connect IQ, `fr255m`) die trainingen opneemt, in de stijl van de Polsslag-app op de telefoon.

- **Vandaag:** hartslag nu en de laatste twaalf uur. Omhoog en Omlaag schuiven een kwartier, Omhoog ingedrukt houden wisselt licht, donker en automatisch (donker bij Niet storen).
- **Sporten:** hardlopen, wandelen, fietsen en kracht. Start pauzeert, Terug maakt een ronde (bij kracht: set of rust), Omhoog en Omlaag wisselen van scherm.
- **Bewaren:** het horloge slaat een gewone training op. Garmin Connect haalt die op, en de app op de telefoon krijgt hem daarvandaan.
- Wordt de app gesloten tijdens een training, dan bewaart hij wat er is.

`Training.mc` neemt op en rekent, de andere bestanden tekenen elk een scherm. De lettertypes komen uit Geist (OFL, zie `packages/shared/fonts/Geist-OFL.txt`): `python3 tools/lettertypes.py <map met 500.ttf>`.

Bouwen gaat net als bij [Rust](../rust/README.md):

```sh
monkeyc -f monkey.jungle -d fr255m -y <sleutel.der> -o bin/Polsslag.prg -r -w
```
