import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class RustApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() {
        return [new RustView()];
    }

    //! Houd Omhoog ingedrukt op de wijzerplaat en kies "aanpassen".
    function getSettingsView() {
        var view = new KiesView();
        return [view, new KiesDelegate(view)];
    }
}
