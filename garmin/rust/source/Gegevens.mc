import Toybox.Activity;
import Toybox.ActivityMonitor;
import Toybox.Lang;
import Toybox.Math;
import Toybox.SensorHistory;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.Weather;

//! Leest de waarden van het horloge. Ontbreekt er een, dan komt er "--".
module Gegevens {
    const GEEN = "--";
    const DAGEN = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"] as Array<String>;
    const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"] as Array<String>;

    function punt(n as Number) as String {
        return n < 1000 ? n.toString() : (n / 1000).toString() + "." + (n % 1000).format("%03d");
    }

    function waarde(soort as Number) as String {
        switch (soort) {
            case Keuzes.HART: return hart();
            case Keuzes.STAPPEN: return getal(ActivityMonitor.getInfo().steps);
            case Keuzes.ACCU: return accuDagen().toString() + " d";
            case Keuzes.WEER: return temperatuur();
            case Keuzes.ENERGIE: return energie();
            case Keuzes.CALORIE: return getal(ActivityMonitor.getInfo().calories);
            case Keuzes.HOOGTE: return hoogte();
        }
        return GEEN;
    }

    function getal(n as Number?) as String {
        return n == null ? GEEN : punt(n);
    }

    function hart() as String {
        var info = Activity.getActivityInfo();
        var slag = info == null ? null : info.currentHeartRate;
        if (slag == null) {
            var laatste = ActivityMonitor.getHeartRateHistory(1, true).next();
            // Ouder dan vijf minuten is geen hartslag van nu meer.
            if (laatste != null && laatste.heartRate != ActivityMonitor.INVALID_HR_SAMPLE
                && laatste.when != null && Time.now().subtract(laatste.when).value() < 300) {
                slag = laatste.heartRate;
            }
        }
        return slag == null ? GEEN : slag.toString();
    }

    function accuDagen() as Number {
        return System.getSystemStats().batteryInDays.toNumber();
    }

    function accuLaag() as Boolean {
        return accuDagen() <= 1;
    }

    function doelGehaald() as Boolean {
        var info = ActivityMonitor.getInfo();
        return info.steps != null && info.stepGoal != null && info.stepGoal > 0 && info.steps >= info.stepGoal;
    }

    function graden(t as Numeric) as String {
        return Math.round(t).toNumber().toString() + "°";
    }

    function temperatuur() as String {
        var weer = Weather.getCurrentConditions();
        return weer == null || weer.temperature == null ? GEEN : graden(weer.temperature);
    }

    function energie() as String {
        var s = SensorHistory.getBodyBatteryHistory({ :period => 1 }).next();
        return s == null || s.data == null ? GEEN : s.data.toNumber().toString();
    }

    function hoogte() as String {
        var s = SensorHistory.getElevationHistory({ :period => 1 }).next();
        if (s == null || s.data == null) {
            return GEEN;
        }
        var m = s.data.toNumber();
        // Vanaf 1000 meter past de eenheid niet meer naast vijf cijfers stappen.
        return m < 1000 ? m.toString() + " m" : punt(m);
    }

    function klok(uur as Number, minuut as Number) as String {
        if (!System.getDeviceSettings().is24Hour) {
            uur = uur % 12 == 0 ? 12 : uur % 12;
        }
        return uur.toString() + ":" + minuut.format("%02d");
    }

    function tijd() as String {
        var nu = System.getClockTime();
        return klok(nu.hour, nu.min);
    }

    function datum(kort as Boolean) as String {
        var nu = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        var dag = DAGEN[(nu.day_of_week as Number) - 1];
        return (kort ? dag.substring(0, 2) : dag) + " " + nu.day + " " + MAANDEN[(nu.month as Number) - 1];
    }

    function onder(keuze as Number) as String {
        if (keuze == Keuzes.ZON) {
            return zon();
        }
        if (keuze == Keuzes.WEERBERICHT) {
            var weer = Weather.getCurrentConditions();
            if (weer == null || weer.lowTemperature == null || weer.highTemperature == null) {
                return "Geen weer";
            }
            return graden(weer.lowTemperature) + " tot " + graden(weer.highTemperature);
        }
        return "";
    }

    //! De eerstvolgende zonsopkomst of zonsondergang, op de plek van het laatste weerbericht.
    function zon() as String {
        var weer = Weather.getCurrentConditions();
        var plek = weer == null ? null : weer.observationLocationPosition;
        if (plek == null) {
            return "";
        }
        var nu = Time.now();
        for (var d = 0; d < 2; d++) {
            var dag = nu.add(new Time.Duration(d * Gregorian.SECONDS_PER_DAY));
            var op = Weather.getSunrise(plek, dag);
            if (op != null && op.greaterThan(nu)) {
                return "Zon op " + klokVan(op);
            }
            var neer = Weather.getSunset(plek, dag);
            if (neer != null && neer.greaterThan(nu)) {
                return "Zon onder " + klokVan(neer);
            }
        }
        return "";
    }

    function klokVan(m as Time.Moment) as String {
        var t = Gregorian.info(m, Time.FORMAT_SHORT);
        return klok(t.hour, t.min);
    }
}
