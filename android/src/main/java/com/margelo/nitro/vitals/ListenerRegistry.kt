package com.margelo.nitro.nitrovitals

import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * Owns the listeners of one probe.
 *
 * [onActive] runs when the first listener is added and [onInactive] when
 * the last one is removed, so a probe only holds a system receiver or
 * callback while someone is listening. Android HybridObjects have no
 * deterministic destructor, so this is what keeps registrations from
 * outliving their use.
 *
 * The lock guards only the empty/non-empty transition. Listeners are never
 * invoked while it is held.
 */
internal class ListenerRegistry<T>(
  private val distinct: Boolean,
  private val onActive: () -> Unit,
  private val onInactive: () -> Unit,
) {
  private val listeners = ConcurrentHashMap<Int, (T) -> Unit>()
  private val nextId = AtomicInteger(0)
  private val transitionLock = Any()

  @Volatile
  private var last: T? = null

  fun add(listener: (T) -> Unit): ListenerSubscription {
    val id = nextId.getAndIncrement()
    synchronized(transitionLock) {
      val wasEmpty = listeners.isEmpty()
      listeners[id] = listener
      if (wasEmpty) {
        try {
          onActive()
        } catch (error: Throwable) {
          listeners.remove(id)
          throw error
        }
      }
    }
    return ListenerSubscription(remove = { remove(id) })
  }

  /** Delivers [value]. With [distinct], a value equal to the previous one is dropped. */
  fun emit(value: T) {
    if (distinct && value == last) return
    last = value
    for (listener in listeners.values) {
      listener(value)
    }
  }

  private fun remove(id: Int) {
    synchronized(transitionLock) {
      val removed = listeners.remove(id) != null
      if (removed && listeners.isEmpty()) {
        last = null
        onInactive()
      }
    }
  }
}
