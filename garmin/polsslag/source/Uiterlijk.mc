import Toybox.Application;
import Toybox.Lang;
import Toybox.System;

//! Licht of donker. Automatisch is donker zolang Niet storen aan staat, net als bij Rust.
module Uiterlijk {
    enum { AUTO, LICHT, DONKER }
    const NAMEN = ["Automatisch", "Altijd licht", "Altijd donker"] as Array<String>;
    var keuze as Number = AUTO;

    function lees() as Void {
        var u = Application.Storage.getValue("uiterlijk");
        if (u instanceof Number) {
            keuze = u;
        }
    }

    function volgende() as String {
        keuze = (keuze + 1) % NAMEN.size();
        Application.Storage.setValue("uiterlijk", keuze);
        return NAMEN[keuze];
    }

    function donker() as Boolean {
        return keuze == DONKER || (keuze == AUTO && System.getDeviceSettings().doNotDisturb);
    }
}
