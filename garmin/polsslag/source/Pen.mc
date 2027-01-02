import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.WatchUi;

//! Kleuren, letters en vormen die elk scherm deelt. Het scherm is rond, 260 bij 260, met 64 kleuren.
class Pen {
    static const TEAL = 0x005555;
    static const WIT = 0xFFFFFF;
    private const DICHT = 4;

    var grond as Number;
    var inkt as Number;
    var zacht as Number;
    var baan as Number;
    var kleur as Number;
    var groot;
    var band;
    var kop;
    var midden;
    var klein;
    private var _icoon;

    function initialize() {
        var d = Uiterlijk.donker();
        grond = d ? 0x000000 : WIT;
        inkt = d ? WIT : 0x000000;
        zacht = d ? 0xAAAAAA : 0x555555;
        baan = d ? 0x555555 : 0xAAAAAA;
        kleur = d ? 0x55AAAA : TEAL;
        groot = WatchUi.loadResource(Rez.Fonts.Groot);
        band = WatchUi.loadResource(Rez.Fonts.Band);
        kop = WatchUi.loadResource(Rez.Fonts.Kop);
        midden = WatchUi.loadResource(Rez.Fonts.Midden);
        klein = WatchUi.loadResource(Rez.Fonts.Klein);
        _icoon = WatchUi.loadResource(Rez.Fonts.Icoon);
    }

    function wis(dc as Dc) as Void {
        dc.setColor(inkt, grond);
        dc.clear();
        dc.setAntiAlias(true);
    }

    function regel(dc as Dc, font, x as Number, grondlijn as Number, s as String, k as Number) as Void {
        schrijf(dc, font, x, grondlijn, s, k, Graphics.TEXT_JUSTIFY_CENTER);
    }

    function schrijf(dc as Dc, font, x as Number, grondlijn as Number, s as String, k as Number, kant as Number) as Void {
        dc.setColor(k, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, grondlijn - Graphics.getFontAscent(font), font, s, kant as Graphics.TextJustification);
    }

    //! Grote cijfers, per teken: met een krappe letterafstand kapt het horloge het laatste cijfer af. Geeft de breedte terug.
    function cijfers(dc as Dc, font, x as Number, grondlijn as Number, s as String, k as Number) as Number {
        var tekens = s.toCharArray();
        var breed = -DICHT * (tekens.size() - 1);
        for (var i = 0; i < tekens.size(); i++) {
            breed += dc.getTextWidthInPixels(tekens[i].toString(), font);
        }
        var px = x - breed / 2;
        for (var i = 0; i < tekens.size(); i++) {
            var teken = tekens[i].toString();
            schrijf(dc, font, px, grondlijn, teken, k, Graphics.TEXT_JUSTIFY_LEFT);
            px += dc.getTextWidthInPixels(teken, font) - DICHT;
        }
        return breed;
    }

    //! Een klok van een uur of langer past alleen in de kleinere cijfers.
    function klok(dc as Dc, x as Number, grondlijn as Number, s as String, k as Number) as Void {
        if (s.length() > 5) {
            cijfers(dc, band, x, grondlijn - 8, s, k);
        } else {
            cijfers(dc, groot, x, grondlijn, s, k);
        }
    }

    function vlak(dc as Dc, y as Number, hoog as Number) as Void {
        dc.setColor(TEAL, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(0, y, 260, hoog);
    }

    //! Icoon van 42 pixels, met het midden op x en y.
    function sport(dc as Dc, soort as Number, x as Number, y as Number, k as Number) as Void {
        dc.setColor(k, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x - 21, y - 21, _icoon, (["a", "b", "c", "d"] as Array<String>)[soort], Graphics.TEXT_JUSTIFY_LEFT);
    }

    //! Hart van ongeveer twee keer r breed.
    function hart(dc as Dc, x as Number, y as Number, r as Number, k as Number) as Void {
        dc.setColor(k, Graphics.COLOR_TRANSPARENT);
        var b = r * 0.54;
        dc.fillCircle(x - r * 0.46, y - r * 0.3, b);
        dc.fillCircle(x + r * 0.46, y - r * 0.3, b);
        dc.fillPolygon([[x - r * 0.93, y - r * 0.03], [x, y - r * 0.35], [x + r * 0.93, y - r * 0.03], [x, y + r * 0.95]] as Array<[Numeric, Numeric]>);
    }

    //! De boog bovenlangs: je kilometer tot nu toe.
    function boog(dc as Dc, deel as Float) as Void {
        dc.setPenWidth(8);
        dc.setColor(baan, Graphics.COLOR_TRANSPARENT);
        dc.drawArc(130, 130, 126, Graphics.ARC_CLOCKWISE, 180, 0);
        var hoek = 180 - Math.round(180 * deel).toNumber();
        if (hoek < 180) {
            dc.setColor(kleur, Graphics.COLOR_TRANSPARENT);
            dc.drawArc(130, 130, 126, Graphics.ARC_CLOCKWISE, 180, hoek);
        }
    }

    //! Hartslag van de laatste minuten als landschap onderin.
    function landschap(dc as Dc, slagen as Array<Number>) as Void {
        dc.setColor(TEAL, Graphics.COLOR_TRANSPARENT);
        var n = slagen.size();
        var som = 0;
        for (var i = 0; i < n; i++) {
            som += slagen[i];
        }
        var gemiddeld = n == 0 ? 0 : som / n;
        var vorige = null;
        for (var i = 0; i < 66; i++) {
            // Nog niet genoeg metingen: trek de eerste door naar links.
            var j = i - (66 - n);
            var h = n == 0 ? gemiddeld : slagen[j < 0 ? 0 : j];
            var y = 170 - (h - gemiddeld) * 1.2;
            y = y < 156 ? 156 : y > 180 ? 180 : y;
            if (vorige != null) {
                dc.fillPolygon([[i * 4 - 4, vorige], [i * 4, y], [i * 4, 260], [i * 4 - 4, 260]] as Array<[Numeric, Numeric]>);
            }
            vorige = y;
        }
    }
}
