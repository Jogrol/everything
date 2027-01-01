import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

//! Tekent Rust. De wijzerplaat en het keuzescherm gebruiken dezelfde tekening.
class Plaat {
    private const GEEL = 0xFFAA00;
    private const GRONDLIJN = { :tijd => 142, :datum => 62, :waarde => 199, :onder => 228 };
    private const VAK_X = [58, 130, 202] as Array<Number>;
    // Tekens in het icoonlettertype, in de volgorde van Keuzes.
    private const ICOON = ["a", "b", "c", "d", "e", "f", "g"] as Array<String>;
    private const HART_VOL = "h";
    private const VINK = "i";
    private const BERICHT = "j";
    private const WEKKER = "k";
    private const MAAN = "l";
    private const TELEFOON_WEG = "m";

    private var _tijd;
    private var _waarde;
    private var _tekst;
    private var _icoon;

    function initialize() {
        _tijd = WatchUi.loadResource(Rez.Fonts.Tijd);
        _waarde = WatchUi.loadResource(Rez.Fonts.Waarde);
        _tekst = WatchUi.loadResource(Rez.Fonts.Tekst);
        _icoon = WatchUi.loadResource(Rez.Fonts.Icoon);
    }

    //! kies: -1 op de wijzerplaat, 0 t/m 2 een vak, 3 de regel onderin, 4 het uiterlijk.
    //! seconde: null zolang het horloge in rust is.
    function teken(dc as Dc, kies as Number, seconde as Number?) as Void {
        var stand = System.getDeviceSettings();
        var donker = Keuzes.uiterlijk == Keuzes.DONKER || (Keuzes.uiterlijk == Keuzes.AUTO && stand.doNotDisturb);
        var grond = donker ? 0x000000 : 0xFFFFFF;
        var inkt = donker ? 0xFFFFFF : 0x000000;
        var zacht = donker ? 0xAAAAAA : 0x555555;
        var rood = donker ? 0xFF5555 : 0xAA0000;
        var teal = donker ? 0x55AAAA : 0x005555;
        var blauw = donker ? 0x55AAFF : 0x0055AA;
        var kiest = kies >= 0;

        dc.setColor(inkt, grond);
        dc.clear();
        dc.setAntiAlias(true);

        if (seconde != null && seconde > 0) {
            dc.setColor(GEEL, Graphics.COLOR_TRANSPARENT);
            dc.setPenWidth(5);
            dc.drawArc(130, 130, 127, Graphics.ARC_CLOCKWISE, 90, (450 - seconde * 6) % 360);
        }

        if (kiest) {
            tekst(dc, 130, 36, kies == 4 ? "Uiterlijk" : "Kies een vak", inkt);
        } else {
            status(dc, stand, zacht);
        }

        var datum = Gegevens.datum(false);
        if (dc.getTextWidthInPixels(datum, _tekst) > 190) {
            datum = Gegevens.datum(true);
        }
        tekst(dc, 130, GRONDLIJN[:datum], datum, zacht);
        regel(dc, _tijd, 130, GRONDLIJN[:tijd], Gegevens.tijd(), kiest ? zacht : inkt);

        var kleuren = [rood, teal, zacht, zacht, blauw, rood, teal] as Array<Number>;
        for (var i = 0; i < 3; i++) {
            var soort = Keuzes.vakken[i];
            var x = VAK_X[i];
            var kleur = kleuren[soort];
            var waardeKleur = inkt;
            var teken = ICOON[soort];
            if (kies == i) {
                dc.setColor(GEEL, Graphics.COLOR_TRANSPARENT);
                dc.fillRoundedRectangle(x - 35, 152, 70, 56, 12);
                kleur = 0x000000;
                waardeKleur = 0x000000;
            } else if (kiest) {
                kleur = zacht;
                waardeKleur = zacht;
            } else if (soort == Keuzes.ACCU && Gegevens.accuLaag()) {
                kleur = rood;
                waardeKleur = rood;
            } else if (soort == Keuzes.STAPPEN && Gegevens.doelGehaald()) {
                dc.setColor(teal, Graphics.COLOR_TRANSPARENT);
                dc.fillCircle(x, 168, 12);
                kleur = grond;
                teken = VINK;
            } else if (soort == Keuzes.HART && seconde != null) {
                teken = HART_VOL;
            }
            icoon(dc, x, 169, teken, kleur);
            regel(dc, _waarde, x, GRONDLIJN[:waarde], Gegevens.waarde(soort), waardeKleur);
        }

        var onder = Gegevens.onder(Keuzes.onder);
        var onderKleur = kiest ? zacht : inkt;
        if (kies == 4) {
            onder = (["Automatisch", "Altijd licht", "Altijd donker"] as Array<String>)[Keuzes.uiterlijk];
        } else if (kies == 3 && onder.equals("")) {
            onder = Keuzes.onder == Keuzes.ZON ? "Zon" : "Leeg";
        }
        if (kies >= 3) {
            dc.setColor(GEEL, Graphics.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(46, 210, 168, 26, 12);
            onderKleur = 0x000000;
        }
        tekst(dc, 130, GRONDLIJN[:onder], onder, onderKleur);
    }

    //! Bovenin: meldingen, telefoon weg, niet storen en wekker. Alleen wat er speelt.
    private function status(dc as Dc, stand as System.DeviceSettings, kleur as Number) as Void {
        var delen = [] as Array<String>;
        if (stand.doNotDisturb) {
            delen.add(MAAN);
        }
        if (!stand.phoneConnected) {
            delen.add(TELEFOON_WEG);
        }
        var meldingen = stand.notificationCount;
        if (meldingen > 0) {
            delen.add(BERICHT);
        }
        if (stand.alarmCount > 0) {
            delen.add(WEKKER);
        }
        var getal = meldingen > 9 ? "9+" : meldingen.toString();
        var getalBreed = meldingen > 0 ? dc.getTextWidthInPixels(getal, _tekst) + 4 : 0;
        // Vier tegelijk passen alleen dicht op elkaar binnen de secondering.
        var tussen = delen.size() > 3 ? 5 : 14;
        var x = 130 - (delen.size() * 20 + (delen.size() - 1) * tussen + getalBreed) / 2;
        for (var i = 0; i < delen.size(); i++) {
            icoon(dc, x + 10, 28, delen[i], kleur);
            x += 20;
            if (delen[i].equals(BERICHT)) {
                dc.drawText(x + 4, 35 - Graphics.getFontAscent(_tekst), _tekst, getal, Graphics.TEXT_JUSTIFY_LEFT);
                x += getalBreed;
            }
            x += tussen;
        }
    }

    private function icoon(dc as Dc, x as Number, y as Number, teken as String, kleur as Number) as Void {
        dc.setColor(kleur, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x - 10, y - 10, _icoon, teken, Graphics.TEXT_JUSTIFY_LEFT);
    }

    private function tekst(dc as Dc, x as Number, grondlijn as Number, s as String, kleur as Number) as Void {
        regel(dc, _tekst, x, grondlijn, s, kleur);
    }

    private function regel(dc as Dc, font, x as Number, grondlijn as Number, s as String, kleur as Number) as Void {
        dc.setColor(kleur, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, grondlijn - Graphics.getFontAscent(font), font, s, Graphics.TEXT_JUSTIFY_CENTER);
    }
}
