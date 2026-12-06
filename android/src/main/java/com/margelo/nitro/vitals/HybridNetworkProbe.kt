package com.margelo.nitro.nitrovitals

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip

/**
 * Network probe. Needs `ACCESS_NETWORK_STATE`, declared in this
 * library's manifest.
 *
 * Snapshots query the active network directly, so the first read is
 * correct without waiting for a callback, and a callback is only
 * registered while someone subscribes.
 */
@Keep
@DoNotStrip
class HybridNetworkProbe : HybridNetworkProbeSpec() {
  private val connectivityManager: ConnectivityManager
    get() = VitalsContext.require().getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

  private val networkCallback: ConnectivityManager.NetworkCallback = object : ConnectivityManager.NetworkCallback() {
    // Fires for signal-strength changes too; the registry drops
    // emissions that did not change the snapshot.
    override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
      listeners.emit(makeSnapshot(capabilities))
    }

    override fun onLost(network: Network) {
      listeners.emit(makeSnapshot(null))
    }
  }

  private val listeners: ListenerRegistry<NetworkSnapshot> = ListenerRegistry(
    distinct = true,
    onActive = { connectivityManager.registerDefaultNetworkCallback(networkCallback) },
    onInactive = { connectivityManager.unregisterNetworkCallback(networkCallback) },
  )

  override val isAvailable: Boolean
    get() = true

  override fun snapshot(): NetworkSnapshot {
    val manager = connectivityManager
    val network = manager.activeNetwork
    val capabilities = if (network == null) null else manager.getNetworkCapabilities(network)
    return makeSnapshot(capabilities)
  }

  override fun subscribe(listener: (NetworkSnapshot) -> Unit): ListenerSubscription {
    return listeners.add(listener)
  }

  private fun makeSnapshot(capabilities: NetworkCapabilities?): NetworkSnapshot {
    // Data Saver is a per-app setting, independent of the current network.
    val isDataSaverOn = connectivityManager.restrictBackgroundStatus ==
      ConnectivityManager.RESTRICT_BACKGROUND_STATUS_ENABLED

    if (capabilities == null || !capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) {
      return NetworkSnapshot(type = NetworkType.NONE, isExpensive = false, isConstrained = isDataSaverOn)
    }
    val type = when {
      capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> NetworkType.WIFI
      capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> NetworkType.CELLULAR
      capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> NetworkType.ETHERNET
      else -> NetworkType.UNKNOWN
    }
    return NetworkSnapshot(
      type = type,
      isExpensive = !capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED),
      isConstrained = isDataSaverOn,
    )
  }
}
