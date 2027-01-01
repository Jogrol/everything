import Toybox.Application;
import Toybox.Lang;

//! Wat de drager zelf kiest: drie vakken, de regel onderin en licht of donker.
module Keuzes {
    enum { HART, STAPPEN, ACCU, WEER, ENERGIE, CALORIE, HOOGTE }
    const AANTAL_SOORTEN = 7;
    enum { ZON, WEERBERICHT, NIETS }
    enum { AUTO, LICHT, DONKER }

    var vakken as Array<Number> = [HART, STAPPEN, ACCU] as Array<Number>;
    var onder as Number = ZON;
    var uiterlijk as Number = AUTO;

    function lees() as Void {
        var v = Application.Storage.getValue("vakken");
        if (v instanceof Array && v.size() == 3) {
            vakken = v as Array<Number>;
        }
        var o = Application.Storage.getValue("onder");
        if (o instanceof Number) {
            onder = o;
        }
        var u = Application.Storage.getValue("uiterlijk");
        if (u instanceof Number) {
            uiterlijk = u;
        }
    }

    function bewaar() as Void {
        Application.Storage.setValue("vakken", vakken);
        Application.Storage.setValue("onder", onder);
        Application.Storage.setValue("uiterlijk", uiterlijk);
    }

    //! Zet een vak een soort verder of terug, en slaat over wat al in een ander vak staat.
    function schuifVak(vak as Number, stap as Number) as Void {
        var n = vakken[vak];
        do {
            n = (n + stap + AANTAL_SOORTEN) % AANTAL_SOORTEN;
        } while (vakken.indexOf(n) >= 0 && vakken.indexOf(n) != vak);
        vakken[vak] = n;
    }
}
