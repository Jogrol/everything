package nl.jogrol.samen

import android.app.Application
import android.content.Context
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

class SamenPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context) = listOf(
    object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) = Widgets.luister(application)
    },
  )
}
