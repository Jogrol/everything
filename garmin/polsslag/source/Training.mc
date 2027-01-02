import Toybox.Activity;
import Toybox.ActivityMonitor;
import Toybox.ActivityRecording;
import Toybox.Attention;
import Toybox.Lang;
import Toybox.Position;
import Toybox.Sensor;
import Toybox.Time;
import Toybox.Timer;
import Toybox.UserProfile;
import Toybox.WatchUi;

//! Neemt een training op en rekent uit wat de schermen laten zien. Tijd in milliseconden, afstand in meters.
class Training {
    enum { LOPEN, WANDELEN, FIETSEN, KRACHT }
    static const NAMEN = ["Hardlopen", "Wandelen", "Fietsen", "Kracht"] as Array<String>;
    private const KM = 1000.0;
    private const HART_PUNTEN = 66;
    private const ROUTE_MAX = 160;

    var sport as Number = LOPEN;
    var gpsKlaar as Boolean = false;
    var rondes as Array<Array<Numeric> > = [] as Array<Array<Numeric> >; // [tijd, afstand]
    var rust as Boolean = false;
    var sets as Number = 1;
    var hartslagen as Array<Number> = [] as Array<Number>;
    var route as Array<Array<Double> > = [] as Array<Array<Double> >;
    var flits as Number = 0; // zoveel seconden nog het scherm met de laatste ronde
    var eindTijd as Number = 0;
    var eindAfstand as Float = 0.0;

    private var _sessie as ActivityRecording.Session?;
    private var _klok as Timer.Timer = new Timer.Timer();
    private var _loopt as Boolean = false;
    private var _tel as Number = 0;
    private var _rondeTijd as Number = 0;
    private var _rondeAfstand as Float = 0.0;
    private var _spoor as Array<Array<Numeric> > = [] as Array<Array<Numeric> >; // [tijd, afstand] van de laatste kilometer
    private var _snelheid as Float = 0.0;
    private var _zones as Array<Number>?;

    function initialize() {
    }

    function buiten() as Boolean {
        return sport != KRACHT;
    }

    //! Aanzetten zodra je een sport kiest, zodat gps en hartslag klaar zijn als je begint.
    function sensorenAan() as Void {
        Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE] as Array<Sensor.SensorType>);
        Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:opPlek));
    }

    function sensorenUit() as Void {
        Position.enableLocationEvents(Position.LOCATION_DISABLE, method(:opPlek));
        Sensor.setEnabledSensors([] as Array<Sensor.SensorType>);
        gpsKlaar = false;
    }

    function opPlek(info as Position.Info) as Void {
        var goed = info.accuracy != null && info.accuracy >= Position.QUALITY_USABLE;
        if (goed != gpsKlaar) {
            gpsKlaar = goed;
            WatchUi.requestUpdate();
        }
        if (goed && _loopt && buiten() && info.position != null) {
            var plek = info.position.toDegrees();
            var n = route.size();
            // Ruwweg vier meter: genoeg voor de vorm op het scherm.
            if (n == 0 || (plek[0] - route[n - 1][0]).abs() + (plek[1] - route[n - 1][1]).abs() > 0.00004d) {
                route.add([plek[0], plek[1]] as Array<Double>);
            }
            if (route.size() > ROUTE_MAX) {
                var dun = [] as Array<Array<Double> >;
                for (var i = 0; i < route.size(); i += 2) {
                    dun.add(route[i]);
                }
                route = dun;
            }
        }
    }

    //! false als het horloge niet wil opnemen.
    function begin() as Boolean {
        // Twee keer snel op Start: er loopt al een opname, en het horloge staat er maar één toe.
        if (_sessie != null) {
            return true;
        }
        rondes = [] as Array<Array<Numeric> >;
        hartslagen = [] as Array<Number>;
        route = [] as Array<Array<Double> >;
        _spoor = [] as Array<Array<Numeric> >;
        rust = false;
        sets = 1;
        flits = 0;
        _tel = 0;
        _rondeTijd = 0;
        _rondeAfstand = 0.0;
        _snelheid = 0.0;
        _zones = UserProfile.getHeartRateZones(sport == FIETSEN ? UserProfile.HR_ZONE_SPORT_BIKING
            : sport == LOPEN ? UserProfile.HR_ZONE_SPORT_RUNNING : UserProfile.HR_ZONE_SPORT_GENERIC);
        if (!buiten()) {
            Position.enableLocationEvents(Position.LOCATION_DISABLE, method(:opPlek));
        }
        var soort = [Activity.SPORT_RUNNING, Activity.SPORT_WALKING, Activity.SPORT_CYCLING, Activity.SPORT_TRAINING];
        _sessie = ActivityRecording.createSession({
            :name => NAMEN[sport],
            :sport => soort[sport],
            :subSport => buiten() ? Activity.SUB_SPORT_GENERIC : Activity.SUB_SPORT_STRENGTH_TRAINING
        });
        if (!verder()) {
            _sessie = null;
            return false;
        }
        _klok.start(method(:tik), 1000, true);
        return true;
    }

    function verder() as Boolean {
        _loopt = _sessie != null && (_sessie as ActivityRecording.Session).start();
        if (_loopt) {
            tril(1);
        }
        return _loopt;
    }

    function pauze() as Void {
        if (_sessie != null) {
            (_sessie as ActivityRecording.Session).stop();
        }
        _loopt = false;
        flits = 0;
        tril(1);
    }

    //! Alleen na pauze. Geeft false als bewaren niet lukte; de training blijft dan staan.
    function bewaar() as Boolean {
        eindTijd = tijd();
        eindAfstand = afstand();
        if (_sessie != null && !(_sessie as ActivityRecording.Session).save()) {
            return false;
        }
        klaar();
        return true;
    }

    function gooiWeg() as Void {
        if (_sessie != null) {
            (_sessie as ActivityRecording.Session).discard();
        }
        klaar();
    }

    private function klaar() as Void {
        _sessie = null;
        _loopt = false;
        _klok.stop();
        sensorenUit();
    }

    function sluit() as Void {
        if (_sessie != null) {
            pauze();
            bewaar();
        }
    }

    function tik() as Void {
        if (_loopt) {
            _tel++;
            var slag = hartslag();
            if (slag != null && _tel % 5 == 1) {
                hartslagen.add(slag);
                if (hartslagen.size() > HART_PUNTEN) {
                    hartslagen = hartslagen.slice(1, null);
                }
            }
            if (flits > 0) {
                flits--;
            }
            if (buiten()) {
                volgAfstand();
            }
        }
        WatchUi.requestUpdate();
    }

    private function volgAfstand() as Void {
        var t = tijd();
        var d = afstand();
        var info = Activity.getActivityInfo();
        var v = info == null || info.currentSpeed == null ? 0.0 : info.currentSpeed;
        // Gps springt: middel over een seconde of vijf.
        _snelheid = _snelheid == 0.0 ? v : _snelheid * 0.8 + v * 0.2;

        var n = _spoor.size();
        if (n == 0 || d - _spoor[n - 1][1] >= 20) {
            _spoor.add([t, d] as Array<Numeric>);
        }
        while (_spoor.size() > 1 && _spoor[1][1] <= d - KM) {
            _spoor = _spoor.slice(1, null);
        }
        if (d - _rondeAfstand >= KM) {
            ronde();
        }
    }

    //! Elke kilometer vanzelf, of met Terug. Bij kracht wisselt het tussen set en rust.
    function ronde() as Void {
        var t = tijd();
        if (_sessie == null || t - _rondeTijd < 1000) {
            return;
        }
        (_sessie as ActivityRecording.Session).addLap();
        if (buiten()) {
            var d = afstand();
            rondes.add([t - _rondeTijd, d - _rondeAfstand] as Array<Numeric>);
            _rondeAfstand = d;
            flits = 5;
            tril(2);
        } else {
            if (rust) {
                sets++;
            }
            rust = !rust;
            tril(1);
        }
        _rondeTijd = t;
    }

    private function tril(keer as Number) as Void {
        if (!(Attention has :vibrate)) {
            return;
        }
        var ritme = [] as Array<Attention.VibeProfile>;
        for (var i = 0; i < keer; i++) {
            ritme.add(new Attention.VibeProfile(80, 250));
            ritme.add(new Attention.VibeProfile(0, 150));
        }
        Attention.vibrate(ritme);
    }

    function tijd() as Number {
        var info = Activity.getActivityInfo();
        return info == null || info.timerTime == null ? 0 : info.timerTime;
    }

    function afstand() as Float {
        var info = Activity.getActivityInfo();
        return info == null || info.elapsedDistance == null ? 0.0 : info.elapsedDistance;
    }

    function hartslag() as Number? {
        var info = Activity.getActivityInfo();
        return info == null ? null : info.currentHeartRate;
    }

    function tijdInRonde() as Number {
        return tijd() - _rondeTijd;
    }

    function deelVanKm() as Float {
        var deel = (afstand() - _rondeAfstand) / KM;
        return deel > 1 ? 1.0 : deel;
    }

    //! Snelheid in meter per seconde over de laatste kilometer, of over alles als je er nog geen hebt.
    function snelheidLaatsteKm() as Float {
        if (_spoor.size() == 0) {
            return 0.0;
        }
        var t = tijd() - _spoor[0][0];
        var d = afstand() - _spoor[0][1];
        return d < 50 || t <= 0 ? 0.0 : d * 1000.0 / t;
    }

    function snelheidNu() as Float {
        return _snelheid;
    }

    //! Verschil in seconden met de ronde ervoor, als die even lang was. Positief is sneller.
    function winst() as Number? {
        var n = rondes.size();
        if (n < 2 || (rondes[n - 1][1] - rondes[n - 2][1]).abs() > 30) {
            return null;
        }
        return Tekst.seconden(rondes[n - 2][0]) - Tekst.seconden(rondes[n - 1][0]);
    }

    //! De grenzen van Garmin: eerst het begin van zone 1, dan het eind van elke zone.
    function zones() as Array<Number>? {
        return _zones;
    }
}
