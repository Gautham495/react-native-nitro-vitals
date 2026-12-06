package com.margelo.nitro.nitrovitals

import android.content.Context
import com.margelo.nitro.NitroModules

/**
 * Resolves the application context on demand. Never cached in a field:
 * it can be null while React Native is still starting.
 */
internal object VitalsContext {
  fun require(): Context {
    val reactContext = NitroModules.applicationContext
      ?: throw Error("Vitals: no application context yet. Is react-native-nitro-modules installed?")
    return reactContext.applicationContext
  }
}
