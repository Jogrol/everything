import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.WatchUi;

//! Bewaard: je route tekent zichzelf.
class KlaarView extends WatchUi.View {
    private var _pen as Pen?;
    private var _loop as Beweging = new Beweging();
    private var _punten as Array<Array<Number> > = [] as Array<Array<Number> >;

    function initialize() {
        View.initialize();
    }

    function onShow() as Void {
        _pen = new Pen();
        _punten = pas($.training().route);
        _loop.begin(24);
    }

    function onHide() as Void {
        _loop.stop();
    }

    //! Past de route in een vak van 130 bij 90 pixels, met het noorden boven.
    private function pas(route as Array<Array<Double> >) as Array<Array<Number> > {
        var uit = [] as Array<Array<Number> >;
        if (route.size() < 3) {
            return uit;
        }
        var laag = route[0][0];
        var hoog = laag;
        var links = route[0][1];
        var rechts = links;
        for (var i = 1; i < route.size(); i++) {
            var p = route[i];
            laag = p[0] < laag ? p[0] : laag;
            hoog = p[0] > hoog ? p[0] : hoog;
            links = p[1] < links ? p[1] : links;
            rechts = p[1] > rechts ? p[1] : rechts;
        }
        var krimp = Math.cos(Math.toRadians(laag)); // een graad oost-west is hier korter
        var breed = (rechts - links) * krimp;
        var lang = hoog - laag;
        if (breed < 0.00001d && lang < 0.00001d) {
            return uit;
        }
        var maat = lang < 0.00001d ? 130 / breed : breed < 0.00001d ? 90 / lang : 130 / breed < 90 / lang ? 130 / breed : 90 / lang;
        for (var i = 0; i < route.size(); i++) {
            uit.add([(130 + ((route[i][1] - links) * krimp - breed / 2) * maat).toNumber(), (72 - (route[i][0] - laag - lang / 2) * maat).toNumber()] as Array<Number>);
        }
        return uit;
    }

    function onUpdate(dc as Dc) as Void {
        var pen = _pen as Pen;
        var training = $.training();
        var tijd = Tekst.duur(Tekst.seconden(training.eindTijd));
        pen.wis(dc);
        var n = _punten.size();
        if (n > 0) {
            dc.setColor(pen.kleur, Graphics.COLOR_TRANSPARENT);
            dc.setPenWidth(6);
            var tot = (n * _loop.waarde()).toNumber();
            for (var i = 1; i < tot; i++) {
                dc.drawLine(_punten[i - 1][0], _punten[i - 1][1], _punten[i][0], _punten[i][1]);
            }
        } else {
            pen.sport(dc, training.sport, 130, 76, pen.kleur);
        }
        var sets = training.sets;
        pen.regel(dc, pen.kop, 130, 161, training.buiten() ? Tekst.km(training.eindAfstand) : sets + (sets == 1 ? " set" : " sets"), pen.inkt);
        pen.regel(dc, pen.midden, 130, 193, tijd, pen.inkt);
        pen.regel(dc, pen.klein, 130, 226, "Bewaard", pen.kleur);
    }
}

class KlaarDelegate extends WatchUi.BehaviorDelegate {
    function initialize() {
        BehaviorDelegate.initialize();
    }

    function onSelect() as Boolean {
        $.gaVandaag();
        return true;
    }

    function onBack() as Boolean {
        $.gaVandaag();
        return true;
    }
}
