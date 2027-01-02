import Toybox.Lang;
import Toybox.Math;
import Toybox.System;

//! Maakt leesbare tekst van getallen, zoals in de app op de telefoon.
module Tekst {
    const GEEN = "--";

    function seconden(ms as Numeric) as Number {
        return (ms / 1000).toNumber();
    }

    function duur(s as Number) as String {
        var uur = s / 3600;
        var min = s / 60;
        return (uur > 0 ? uur.toString() + ":" + (min % 60).format("%02d") : min.toString()) + ":" + (s % 60).format("%02d");
    }

    function komma(f as Float, cijfers as Number) as String {
        var s = f.format("%." + cijfers + "f");
        var punt = s.find(".");
        return punt == null ? s : s.substring(0, punt) + "," + s.substring(punt + 1, s.length());
    }

    //! Naar beneden afgerond: 5,00 staat er pas als je er bent.
    function km(m as Float) as String {
        return komma(Math.floor(m / 10) / 100.0, 2) + " km";
    }

    //! Tempo per kilometer, bij fietsen kilometers per uur.
    function tempo(v as Float, fiets as Boolean) as String {
        if (fiets) {
            return v < 0.5 ? GEEN : komma(v * 3.6, 1);
        }
        // Langzamer dan twintig minuten per kilometer is stilstaan.
        return v < 0.83 ? GEEN : duur(Math.round(1000 / v).toNumber());
    }

    function klok(uur as Number, minuut as Number) as String {
        if (!System.getDeviceSettings().is24Hour) {
            uur = uur % 12 == 0 ? 12 : uur % 12;
        }
        return uur.toString() + ":" + minuut.format("%02d");
    }

    function slag(n as Number?) as String {
        return n == null ? GEEN : n.toString();
    }
}
