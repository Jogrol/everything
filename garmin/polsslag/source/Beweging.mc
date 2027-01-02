import Toybox.Lang;
import Toybox.Timer;
import Toybox.WatchUi;

//! Laat een waarde van 0 naar 1 lopen, snel beginnend en rustig eindigend.
class Beweging {
    private var _klok as Timer.Timer = new Timer.Timer();
    private var _stap as Number = 0;
    private var _stappen as Number = 1;

    function initialize() {
    }

    function begin(stappen as Number) as Void {
        _stap = 0;
        _stappen = stappen;
        _klok.start(method(:tik), 60, true);
    }

    function stop() as Void {
        _klok.stop();
        _stap = _stappen;
    }

    function tik() as Void {
        _stap++;
        if (_stap >= _stappen) {
            _klok.stop();
        }
        WatchUi.requestUpdate();
    }

    function waarde() as Float {
        var rest = 1.0 - _stap.toFloat() / _stappen;
        return 1.0 - rest * rest * rest;
    }
}
