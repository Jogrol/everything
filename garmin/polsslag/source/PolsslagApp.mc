import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

class PolsslagApp extends Application.AppBase {
    // Blijft leeg in het overzicht van Garmin: daar is te weinig geheugen en valt niets op te nemen.
    var training as Training?;

    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() {
        training = new Training();
        Uiterlijk.lees();
        var view = new VandaagView();
        return [view, new VandaagDelegate(view)];
    }

    (:glance)
    function getGlanceView() {
        return [new Overzicht()];
    }

    //! Sluit het horloge de app, dan gaat een lopende training niet verloren.
    function onStop(state) as Void {
        if (training != null) {
            (training as Training).sluit();
        }
    }
}

function training() as Training {
    return (Application.getApp() as PolsslagApp).training as Training;
}

//! Er staat altijd één scherm open, zodat Terug nooit op een oud scherm uitkomt.
function ga(view as WatchUi.View, bediening as WatchUi.BehaviorDelegate) as Void {
    WatchUi.switchToView(view, bediening, WatchUi.SLIDE_IMMEDIATE);
}

function gaVandaag() as Void {
    var view = new VandaagView();
    ga(view, new VandaagDelegate(view));
}
