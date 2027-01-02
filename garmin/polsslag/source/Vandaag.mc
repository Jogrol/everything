import Toybox.Activity;
import Toybox.ActivityMonitor;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.SensorHistory;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.Timer;
import Toybox.WatchUi;

//! Eerste scherm: je hartslag nu, en de laatste twaalf uur als landschap waar je over terugschuift.
class VandaagView extends WatchUi.View {
    private const UREN = 12;
    private const VAKKEN = 107; // twee pixels per vak; rechts daarvan begint de ronde rand
    private const SCHUIF = 15; // minuten per druk op de knop
    private const PER_KEER = 250; // metingen per keer: meer duurt te lang voor het horloge

    private var _pen as Pen?;
    private var _klok as Timer.Timer = new Timer.Timer();
    private var _som as Array<Number>;
    private var _aantal as Array<Number>;
    private var _metingen as SensorHistory.SensorHistoryIterator?;
    private var _nu as Number;
    private var _terug as Number = 0;
    private var _tel as Number = 0;
    private var _komtOp as Float = 1.0;
    private var _melding as String?;

    function initialize() {
        View.initialize();
        _nu = Time.now().value();
        _som = new Array<Number>[VAKKEN];
        _aantal = new Array<Number>[VAKKEN];
        for (var i = 0; i < VAKKEN; i++) {
            _som[i] = 0;
            _aantal[i] = 0;
        }
    }

    function onShow() as Void {
        _pen = new Pen();
        _metingen = SensorHistory.getHeartRateHistory({
            :period => new Time.Duration(UREN * 3600),
            :order => SensorHistory.ORDER_NEWEST_FIRST
        });
        _tel = 0;
        _klok.start(method(:tik), 60, true);
    }

    function onHide() as Void {
        _klok.stop();
    }

    //! Eerst snel: landschap inlezen en laten opkomen. Daarna klopt het hart nog een halve minuut, dat spaart de accu.
    function tik() as Void {
        if (_komtOp > 0 || _metingen != null) {
            leesVerder();
            _komtOp = _komtOp < 0.02 ? 0.0 : _komtOp * 0.72;
            if (_komtOp == 0 && _metingen == null) {
                _klok.stop();
                _klok.start(method(:tik), 500, true);
            }
        } else {
            _tel++;
            if (_tel == 4) {
                _melding = null;
            }
            if (_tel > 60) {
                _klok.stop();
                _klok.start(method(:traag), 20000, true);
            }
        }
        WatchUi.requestUpdate();
    }

    function traag() as Void {
        WatchUi.requestUpdate();
    }

    private function leesVerder() as Void {
        if (_metingen == null) {
            return;
        }
        for (var i = 0; i < PER_KEER; i++) {
            var s = (_metingen as SensorHistory.SensorHistoryIterator).next();
            if (s == null) {
                _metingen = null;
                return;
            }
            if (s.data != null && s.when != null) {
                var vak = (VAKKEN - 1) - (_nu - s.when.value()) * (VAKKEN - 1) / (UREN * 3600);
                if (vak < 0) {
                    _metingen = null;
                    return;
                }
                if (vak < VAKKEN) {
                    _som[vak] += s.data.toNumber();
                    _aantal[vak]++;
                }
            }
        }
    }

    private function wakker() as Void {
        _tel = 0;
        if (_komtOp == 0 && _metingen == null) {
            _klok.stop();
            _klok.start(method(:tik), 500, true);
        }
        WatchUi.requestUpdate();
    }

    function schuif(stap as Number) as Void {
        _terug += stap;
        var max = 41; // verder terug valt de stip buiten het ronde scherm
        _terug = _terug < 0 ? 0 : _terug > max ? max : _terug;
        wakker();
    }

    //! true als er iets terug te zetten viel.
    function naarNu() as Boolean {
        if (_terug == 0) {
            return false;
        }
        _terug = 0;
        wakker();
        return true;
    }

    function meld(s as String) as Void {
        _pen = new Pen();
        _melding = s;
        wakker();
    }

    private function slagVan(vak as Number) as Number? {
        return _aantal[vak] == 0 ? null : _som[vak] / _aantal[vak];
    }

    private function slagNu() as Number? {
        var info = Activity.getActivityInfo();
        if (info != null && info.currentHeartRate != null) {
            return info.currentHeartRate;
        }
        var s = ActivityMonitor.getHeartRateHistory(1, true).next();
        return s == null || s.heartRate == ActivityMonitor.INVALID_HR_SAMPLE ? null : s.heartRate;
    }

    private function hoogte(slag as Number?) as Number {
        var y = slag == null ? 212 : 212 - (slag - 55) * 72 / 100;
        return y > 214 ? 214 : y < 130 ? 130 : y;
    }

    function onUpdate(dc as Dc) as Void {
        var pen = _pen as Pen;
        pen.wis(dc);
        var zak = (130 * _komtOp).toNumber();
        dc.setColor(Pen.TEAL, Graphics.COLOR_TRANSPARENT);
        var y = 212;
        for (var i = 0; i < VAKKEN; i++) {
            y = hoogte(slagVan(i));
            dc.fillRectangle(i * 2, y + zak, 2, 260 - y);
        }
        dc.fillRectangle(VAKKEN * 2, y + zak, 260 - VAKKEN * 2, 260 - y);

        var vak = (VAKKEN - 1) - _terug * SCHUIF * (VAKKEN - 1) / (UREN * 60);
        var slag = _terug == 0 ? slagNu() : slagVan(vak);
        var x = vak * 2;
        var punt = hoogte(slagVan(vak)) + zak;
        if (_terug > 0) {
            dc.setColor(pen.inkt, Graphics.COLOR_TRANSPARENT);
            dc.fillRectangle(x, 128, 2, 86);
        }
        dc.setColor(pen.grond, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x, punt, 8);
        dc.setColor(pen.inkt, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x, punt, 5);

        var t = Gregorian.info(new Time.Moment(Time.now().value() - _terug * SCHUIF * 60), Time.FORMAT_SHORT);
        var tijd = Tekst.klok(t.hour as Number, t.min as Number);
        pen.regel(dc, pen.klein, 130, 40, _melding != null ? _melding as String : _terug == 0 ? "Nu, " + tijd : tijd, pen.inkt);
        var breed = pen.cijfers(dc, pen.groot, 114, 116, Tekst.slag(slag), pen.inkt);
        pen.hart(dc, 114 + breed / 2 + 20, 91, _tel % 2 == 1 ? 15 : 12, pen.kleur);
        pen.regel(dc, pen.klein, 130, 239, "Start: sporten", Pen.WIT);
    }
}

class VandaagDelegate extends WatchUi.BehaviorDelegate {
    private var _view as VandaagView;

    function initialize(view as VandaagView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    function onPreviousPage() as Boolean {
        _view.schuif(1);
        return true;
    }

    function onNextPage() as Boolean {
        _view.schuif(-1);
        return true;
    }

    function onSelect() as Boolean {
        $.training().sensorenAan();
        $.ga(new KiesView(), new KiesDelegate());
        return true;
    }

    //! Terug gaat eerst naar nu, daarna pas uit de app.
    function onBack() as Boolean {
        return _view.naarNu();
    }

    //! Omhoog ingedrukt houden: licht, donker of automatisch.
    function onMenu() as Boolean {
        _view.meld(Uiterlijk.volgende());
        return true;
    }
}
