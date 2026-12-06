package com.margelo.nitro.nitrovitals

import android.content.Context
import android.os.storage.StorageManager
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.core.Promise
import java.io.File

/**
 * Storage probe.
 *
 * `getAllocatableBytes` is what Android recommends for "is there room to
 * write this?", because it counts cached data the system will clear.
 */
@Keep
@DoNotStrip
class HybridStorageProbe : HybridStorageProbeSpec() {
  private val context: Context
    get() = VitalsContext.require()

  private val storageManager: StorageManager
    get() = context.getSystemService(Context.STORAGE_SERVICE) as StorageManager

  override val isAvailable: Boolean
    get() = true

  override fun snapshot(path: String?): StorageSnapshot {
    val file = resolve(path)
    val uuid = storageManager.getUuidForPath(file)
    val available = storageManager.getAllocatableBytes(uuid)
    return StorageSnapshot(availableBytes = available.toDouble(), path = file.absolutePath)
  }

  override fun reserve(bytes: Double, path: String?): Promise<Boolean> {
    return Promise.parallel {
      try {
        val uuid = storageManager.getUuidForPath(resolve(path))
        // Frees other apps' caches if needed. Not tied to a file, so
        // another app can still take the space afterwards.
        storageManager.allocateBytes(uuid, bytes.toLong())
        true
      } catch (error: java.io.IOException) {
        false
      }
    }
  }

  private fun resolve(path: String?): File {
    if (path == null) return context.cacheDir
    val file = File(path)
    if (!file.exists()) {
      throw IllegalArgumentException("Vitals: path does not exist: $path")
    }
    return file
  }
}
