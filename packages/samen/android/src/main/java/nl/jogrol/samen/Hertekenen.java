package nl.jogrol.samen;

import android.content.Context;
import expo.modules.widgets.WidgetsUpdater;

/** In Java, want expo-widgets geeft dit niet vrij aan Kotlin buiten zijn eigen module. */
final class Hertekenen {
  private Hertekenen() {}

  static void widget(Context context, String naam) {
    WidgetsUpdater.INSTANCE.reload(context, naam);
  }
}
