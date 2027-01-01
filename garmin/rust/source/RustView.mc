import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

class RustView extends WatchUi.WatchFace {
    private var _plaat as Plaat?;
    private var _wakker as Boolean = true;

    function initialize() {
        WatchFace.initialize();
    }

    function onLayout(dc as Dc) as Void {
        _plaat = new Plaat();
    }

    function onShow() as Void {
        Keuzes.lees();
    }

    function onUpdate(dc as Dc) as Void {
        (_plaat as Plaat).teken(dc, -1, _wakker ? System.getClockTime().sec : null);
    }

    //! Na een polsbeweging tekent het horloge een seconde of tien lang elke seconde.
    function onExitSleep() as Void {
        _wakker = true;
    }

    function onEnterSleep() as Void {
        _wakker = false;
        WatchUi.requestUpdate();
    }
}
