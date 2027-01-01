import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

//! Keuzescherm: Omhoog en Omlaag wisselen, Start gaat door, Terug is klaar.
class KiesView extends WatchUi.View {
    private var _plaat as Plaat?;
    var plek as Number = 0;

    function initialize() {
        View.initialize();
    }

    function onLayout(dc as Dc) as Void {
        Keuzes.lees();
        _plaat = new Plaat();
    }

    function onUpdate(dc as Dc) as Void {
        (_plaat as Plaat).teken(dc, plek, null);
    }
}

class KiesDelegate extends WatchUi.BehaviorDelegate {
    private var _view as KiesView;

    function initialize(view as KiesView) {
        BehaviorDelegate.initialize();
        _view = view;
    }

    private function wissel(stap as Number) as Boolean {
        if (_view.plek < 3) {
            Keuzes.schuifVak(_view.plek, stap);
        } else if (_view.plek == 3) {
            Keuzes.onder = (Keuzes.onder + stap + 3) % 3;
        } else {
            Keuzes.uiterlijk = (Keuzes.uiterlijk + stap + 3) % 3;
        }
        Keuzes.bewaar();
        WatchUi.requestUpdate();
        return true;
    }

    function onPreviousPage() as Boolean {
        return wissel(-1);
    }

    function onNextPage() as Boolean {
        return wissel(1);
    }

    function onSelect() as Boolean {
        if (_view.plek == 4) {
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        } else {
            _view.plek++;
            WatchUi.requestUpdate();
        }
        return true;
    }
}
