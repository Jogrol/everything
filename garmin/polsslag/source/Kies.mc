import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

//! Kies je sport. Gps en hartslag gaan hier al aan.
class KiesView extends WatchUi.View {
    private var _pen as Pen?;
    var mislukt as Boolean = false;

    function initialize() {
        View.initialize();
    }

    function onShow() as Void {
        _pen = new Pen();
    }

    function onUpdate(dc as Dc) as Void {
        var pen = _pen as Pen;
        var training = $.training();
        var n = Training.NAMEN.size();
        pen.wis(dc);
        pen.regel(dc, pen.midden, 130, 66, Training.NAMEN[(training.sport + n - 1) % n], pen.zacht);
        pen.vlak(dc, 91, 78);
        pen.sport(dc, training.sport, 54, 130, Pen.WIT);
        pen.schrijf(dc, pen.kop, 86, 141, Training.NAMEN[training.sport], Pen.WIT, Graphics.TEXT_JUSTIFY_LEFT);
        pen.regel(dc, pen.midden, 130, 206, Training.NAMEN[(training.sport + 1) % n], pen.zacht);
        var onder = mislukt ? "Opnemen lukt niet" : !training.buiten() ? "Start: beginnen" : training.gpsKlaar ? "Gps klaar" : "Zoekt gps";
        pen.regel(dc, pen.klein, 130, 236, onder, pen.kleur);
    }
}

class KiesDelegate extends WatchUi.BehaviorDelegate {
    function initialize() {
        BehaviorDelegate.initialize();
    }

    private function blader(stap as Number) as Boolean {
        var n = Training.NAMEN.size();
        $.training().sport = ($.training().sport + stap + n) % n;
        WatchUi.requestUpdate();
        return true;
    }

    function onPreviousPage() as Boolean {
        return blader(-1);
    }

    function onNextPage() as Boolean {
        return blader(1);
    }

    function onSelect() as Boolean {
        if ($.training().begin()) {
            var view = new SportView();
            $.ga(view, new SportDelegate(view));
        } else {
            var view = new KiesView();
            view.mislukt = true;
            $.training().sensorenAan();
            $.ga(view, new KiesDelegate());
        }
        return true;
    }

    function onBack() as Boolean {
        $.training().sensorenUit();
        $.gaVandaag();
        return true;
    }
}
