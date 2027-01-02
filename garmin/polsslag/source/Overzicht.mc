import Toybox.ActivityMonitor;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

//! De regel in het overzicht van Garmin. Het horloge tekent zelf het icoon ernaast.
(:glance)
class Overzicht extends WatchUi.GlanceView {
    function initialize() {
        GlanceView.initialize();
    }

    function onUpdate(dc as Dc) as Void {
        var s = ActivityMonitor.getHeartRateHistory(1, true).next();
        var slag = s == null || s.heartRate == ActivityMonitor.INVALID_HR_SAMPLE ? "--" : s.heartRate.toString();
        var midden = dc.getHeight() / 2;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, midden, Graphics.FONT_GLANCE, "Polsslag", Graphics.TEXT_JUSTIFY_LEFT);
        dc.drawText(0, midden - dc.getFontHeight(Graphics.FONT_GLANCE_NUMBER), Graphics.FONT_GLANCE_NUMBER, slag, Graphics.TEXT_JUSTIFY_LEFT);
    }
}
