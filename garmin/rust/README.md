# Rust

Wijzerplaat voor de Garmin Forerunner 255 Music (Connect IQ, `fr255m`), in de huisstijl van de mini apps.

- Houd Omhoog ingedrukt en kies aanpassen: drie vakken, de regel onderin, en licht, donker of automatisch (donker bij niet storen).
- De boodschappen staan er nog niet op. Dat kan pas als er een boodschappen-app op het horloge staat die het aantal doorgeeft.
- De plek is alleen nodig om uit te rekenen wanneer de zon op- en ondergaat.
- De lettertypes in `resources/fonts` komen uit Geist (OFL, zie `packages/shared/fonts/Geist-OFL.txt`). Opnieuw maken: `python3 tools/lettertypes.py <map met 500.ttf>`.

Bouwen, met de Connect IQ SDK, het toestel `fr255m` uit de SDK Manager en een eigen ontwikkelsleutel:

```sh
monkeyc -f monkey.jungle -d fr255m -y <sleutel.der> -o Rust.prg -r -w
```

Zet `Rust.prg` via usb in `GARMIN/APPS` op het horloge. De sleutel hoort niet in git.
