import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

//! Tijdens het sporten: tijd, alles op één scherm, rondes of hartslag. Kracht heeft één eigen scherm.
class SportView extends WatchUi.View {
    enum { TIJD, ALLES, RONDES, HART }
    private const SCHERMEN = 4;

    private var _pen as Pen?;
    private var _scherm as Number = TIJD;
    private var _stijgt as Beweging = new Beweging();
    private var _flitste as Boolean = false;

    function initialize() {
        View.initialize();
    }

    function onShow() as Void {
        _pen = new Pen();
    }

    function onHide() as Void {
        _stijgt.stop();
    }

    function blader(stap as Number) as Void {
        var training = $.training();
        if (training.flits > 0) {
            training.flits = 0;
        } else if (training.buiten()) {
            _scherm = (_scherm + stap + SCHERMEN) % SCHERMEN;
        }
        WatchUi.requestUpdate();
    }

    function onUpdate(dc as Dc) as Void {
        var pen = _pen as Pen;
        var training = $.training();
        pen.wis(dc);
        var flitst = training.flits > 0;
        if (flitst && !_flitste) {
            _stijgt.begin(8);
        }
        _flitste = flitst;
        if (flitst) {
            ronde(dc, pen, training);
        } else if (!training.buiten()) {
            kracht(dc, pen, training);
        } else if (_scherm == TIJD) {
            tijd(dc, pen, training);
        } else if (_scherm == ALLES) {
            alles(dc, pen, training);
        } else if (_scherm == RONDES) {
            rondes(dc, pen, training);
        } else {
            hart(dc, pen, training);
        }
    }

    private function totaal(training as Training) as String {
        return Tekst.duur(Tekst.seconden(training.tijd()));
    }

    private function tijd(dc as Dc, pen as Pen, training as Training) as Void {
        var fiets = training.sport == Training.FIETSEN;
        pen.boog(dc, training.deelVanKm());
        pen.landschap(dc, training.hartslagen);
        pen.regel(dc, pen.kop, 130, 62, Tekst.km(training.afstand()), pen.inkt);
        pen.klok(dc, 130, 137, totaal(training), pen.inkt);
        pen.regel(dc, pen.kop, 82, 214, Tekst.tempo(training.snelheidNu(), fiets), Pen.WIT);
        pen.regel(dc, pen.klein, 88, 238, fiets ? "km per uur" : "per km", Pen.WIT);
        pen.regel(dc, pen.kop, 180, 214, Tekst.slag(training.hartslag()), Pen.WIT);
        pen.hart(dc, 172, 231, 9, Pen.WIT);
    }

    private function alles(dc as Dc, pen as Pen, training as Training) as Void {
        var fiets = training.sport == Training.FIETSEN;
        pen.boog(dc, training.deelVanKm());
        pen.regel(dc, pen.kop, 130, 61, Tekst.km(training.afstand()), pen.inkt);
        pen.vlak(dc, 76, 68);
        pen.cijfers(dc, pen.band, 130, 130, totaal(training), Pen.WIT);
        pen.regel(dc, pen.kop, 78, 179, Tekst.tempo(training.snelheidLaatsteKm(), fiets), pen.inkt);
        pen.regel(dc, pen.klein, 79, 201, training.afstand() < 1000 ? "gemiddeld" : "laatste km", pen.zacht);
        pen.regel(dc, pen.kop, 182, 179, Tekst.tempo(training.snelheidNu(), fiets), pen.inkt);
        pen.regel(dc, pen.klein, 182, 201, fiets ? "km/u nu" : "tempo nu", pen.zacht);
        pen.hart(dc, 101, 230, 11, pen.kleur);
        pen.schrijf(dc, pen.kop, 119, 241, Tekst.slag(training.hartslag()), pen.inkt, Graphics.TEXT_JUSTIFY_LEFT);
    }

    private function rondes(dc as Dc, pen as Pen, training as Training) as Void {
        var lijst = training.rondes;
        var n = lijst.size();
        pen.regel(dc, pen.klein, 130, 42, "Ronde " + (n + 1), pen.inkt);
        pen.vlak(dc, 55, 74);
        pen.cijfers(dc, pen.band, 130, 111, Tekst.duur(Tekst.seconden(training.tijdInRonde())), Pen.WIT);
        if (n == 0) {
            pen.regel(dc, pen.klein, 130, 168, "Terug: nieuwe ronde", pen.zacht);
            return;
        }
        // De balk is langer naarmate je sneller was: seconden per kilometer, vergeleken met wat in beeld staat.
        var toon = n < 3 ? n : 3;
        var tempo = [] as Array<Float>;
        var snelst = null;
        var traagst = null;
        for (var i = 0; i < toon; i++) {
            var r = lijst[n - 1 - i];
            var t = r[1] > 0 ? r[0] / r[1].toFloat() : 0.0;
            tempo.add(t);
            snelst = snelst == null || t < snelst ? t : snelst;
            traagst = traagst == null || t > traagst ? t : traagst;
        }
        for (var i = 0; i < toon; i++) {
            var kant = ([26, 38, 60] as Array<Number>)[i];
            var y = 162 + i * 32;
            var verschil = traagst > snelst ? (tempo[i] - snelst) / (traagst - snelst) : 0.0;
            pen.schrijf(dc, pen.klein, kant - 4, y, (n - i).toString(), pen.zacht, Graphics.TEXT_JUSTIFY_LEFT);
            var eind = 260 - kant;
            var s = Tekst.duur(Tekst.seconden(lijst[n - 1 - i][0]));
            var ruimte = eind - dc.getTextWidthInPixels(s, pen.midden) - 12 - (kant + 24);
            dc.setColor(tempo[i] == snelst ? pen.kleur : 0x55AAAA, Graphics.COLOR_TRANSPARENT);
            if (tempo[i] != snelst && pen.kleur == 0x55AAAA) {
                dc.setColor(pen.baan, Graphics.COLOR_TRANSPARENT);
            }
            dc.fillRoundedRectangle(kant + 24, y - 12, ruimte * (1 - 0.45 * verschil), 10, 5);
            pen.schrijf(dc, pen.midden, eind, y, s, pen.inkt, Graphics.TEXT_JUSTIFY_RIGHT);
        }
    }

    private function hart(dc as Dc, pen as Pen, training as Training) as Void {
        var slag = training.hartslag();
        var grenzen = training.zones();
        var zone = -1;
        if (slag != null && grenzen != null && grenzen.size() == 6) {
            zone = 0;
            while (zone < 4 && slag > grenzen[zone + 1]) {
                zone++;
            }
        }
        var donker = pen.grond == 0;
        var tinten = (donker ? [0x55AAAA, 0x55AAAA, 0x00FFFF, 0xAAFFFF, 0xFFFFFF] : [0x55AAAA, 0x55AAAA, 0x00AAAA, 0x005555, 0x000000]) as Array<Number>;
        for (var i = 0; i < 5; i++) {
            dc.setPenWidth(i == zone ? 16 : 6);
            dc.setColor(i == zone ? tinten[i] : pen.baan, Graphics.COLOR_TRANSPARENT);
            var van = (585 - i * 54 - 2) % 360; // 225 graden is linksonder, met de klok mee
            dc.drawArc(130, 130, 122, Graphics.ARC_CLOCKWISE, van, (van + 360 - 50) % 360);
        }
        pen.hart(dc, 130, 62, 15, pen.kleur);
        pen.cijfers(dc, pen.groot, 130, 150, Tekst.slag(slag), pen.inkt);
        if (zone >= 0) {
            pen.regel(dc, pen.midden, 130, 186, (["Warm", "Rustig", "Pittig", "Zwaar", "Maximaal"] as Array<String>)[zone], pen.inkt);
            pen.regel(dc, pen.klein, 130, 212, (zone < 4 ? "tot " + grenzen[zone + 1] : "boven " + grenzen[4]), pen.zacht);
        }
    }

    private function kracht(dc as Dc, pen as Pen, training as Training) as Void {
        pen.landschap(dc, training.hartslagen);
        pen.regel(dc, pen.kop, 130, 62, training.rust ? "Rust" : "Set " + training.sets, pen.inkt);
        pen.klok(dc, 130, 139, Tekst.duur(Tekst.seconden(training.tijdInRonde())), pen.inkt);
        pen.regel(dc, pen.midden, 84, 215, totaal(training), Pen.WIT);
        pen.regel(dc, pen.midden, 168, 215, Tekst.slag(training.hartslag()), Pen.WIT);
        pen.hart(dc, 202, 207, 9, Pen.WIT);
        pen.regel(dc, pen.klein, 130, 241, training.rust ? "Terug: set" : "Terug: rust", Pen.WIT);
    }

    private function ronde(dc as Dc, pen as Pen, training as Training) as Void {
        var n = training.rondes.size();
        pen.vlak(dc, 260 - (260 * _stijgt.waarde()).toNumber(), 260);
        if (n == 0 || _stijgt.waarde() < 0.7) {
            return;
        }
        var laatste = training.rondes[n - 1];
        pen.regel(dc, pen.midden, 130, 72, "Ronde " + n, Pen.WIT);
        pen.klok(dc, 130, 152, Tekst.duur(Tekst.seconden(laatste[0])), Pen.WIT);
        var winst = training.winst();
        var onder = winst == null ? Tekst.km(laatste[1].toFloat())
            : winst == 0 ? "even snel" : winst.abs() + (winst > 0 ? " s sneller" : " s langzamer");
        pen.regel(dc, pen.midden, 130, 196, onder, Pen.WIT);
    }
}

class SportDelegate extends WatchUi.BehaviorDelegate {
    private var _view as SportView;

    function initialize(view as SportView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    function onPreviousPage() as Boolean {
        _view.blader(-1);
        return true;
    }

    function onNextPage() as Boolean {
        _view.blader(1);
        return true;
    }

    function onSelect() as Boolean {
        // Per ongeluk dubbel drukken bij het begin mag niet meteen pauzeren.
        if ($.training().tijd() < 1000) {
            return true;
        }
        $.training().pauze();
        var view = new PauzeView();
        $.ga(view, new PauzeDelegate(view));
        return true;
    }

    //! Zoals bij Garmin zelf: Terug maakt tijdens het sporten een ronde.
    function onBack() as Boolean {
        $.training().ronde();
        WatchUi.requestUpdate();
        return true;
    }
}
