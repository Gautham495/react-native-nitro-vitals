package com.margelo.nitro.nitrovitals
  
import com.facebook.proguard.annotations.DoNotStrip

@DoNotStrip
class NitroVitals : HybridNitroVitalsSpec() {
  override fun multiply(a: Double, b: Double): Double {
    return a * b
  }
}
