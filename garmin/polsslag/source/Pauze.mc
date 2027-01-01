import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

//! Pauze: verder, bewaren of weggooien. Weggooien vraagt eerst of je het zeker weet.
class PauzeView extends WatchUi.View {
    enum { VERDER, BEWAREN, WEGGOOIEN }
    private var _pen as Pen?;
    var keuze as Number = VERDER;
    var zeker as Boolean = false;
    var mislukt as Boolean = false;

    function initialize() {
        View.initialize();
    }

    function onShow() as Void {
        _pen = new Pen();
    }

    function onUpdate(dc as Dc) as Void {
        var pen = _pen as Pen;
        pen.wis(dc);
        if (zeker) {
            pen.regel(dc, pen.kop, 130, 86, "Training", pen.inkt);
            pen.regel(dc, pen.kop, 130, 120, "weggooien?", pen.inkt);
            pen.regel(dc, pen.klein, 130, 172, "Start: weggooien", pen.grond == 0 ? 0xFFAAAA : 0xAA0000);
            pen.regel(dc, pen.klein, 130, 204, "Terug: toch niet", pen.zacht);
            return;
        }
        var tijd = Tekst.duur(Tekst.seconden($.training().tijd()));
        pen.regel(dc, pen.klein, 130, 46, mislukt ? "Bewaren lukt niet" : "Pauze, " + tijd, pen.inkt);
        var namen = ["Verder", "Bewaren", "Weggooien"] as Array<String>;
        for (var i = 0; i < 3; i++) {
            var y = 66 + i * 54;
            if (i == keuze) {
                dc.setColor(Pen.TEAL, Graphics.COLOR_TRANSPARENT);
                dc.fillRoundedRectangle(40, y, 180, 48, 24);
            }
            pen.regel(dc, pen.midden, 130, y + 33, namen[i], i == keuze ? Pen.WIT : pen.inkt);
        }
    }
}

class PauzeDelegate extends WatchUi.BehaviorDelegate {
    private var _view as PauzeView;

    function initialize(view as PauzeView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    private function blader(stap as Number) as Boolean {
        if (!_view.zeker) {
            _view.keuze = (_view.keuze + stap + 3) % 3;
            WatchUi.requestUpdate();
        }
        return true;
    }

    function onPreviousPage() as Boolean {
        return blader(-1);
    }

    function onNextPage() as Boolean {
        return blader(1);
    }

    private function verder() as Void {
        $.training().verder();
        var view = new SportView();
        $.ga(view, new SportDelegate(view));
    }

    function onSelect() as Boolean {
        if (_view.zeker) {
            $.training().gooiWeg();
            $.gaVandaag();
        } else if (_view.keuze == PauzeView.VERDER) {
            verder();
        } else if (_view.keuze == PauzeView.WEGGOOIEN) {
            _view.zeker = true;
        } else if ($.training().bewaar()) {
            $.ga(new KlaarView(), new KlaarDelegate());
        } else {
            _view.mislukt = true;
        }
        WatchUi.requestUpdate();
        return true;
    }

    function onBack() as Boolean {
        if (_view.zeker) {
            _view.zeker = false;
            WatchUi.requestUpdate();
        } else {
            verder();
        }
        return true;
    }
}
