package expo.modules.roomcapture

/** Metres, monotonic frame timestamps. Repeated camera frames never count twice. */
internal class StableFloor {
  private val samples = ArrayDeque<FloatArray>()
  private var timestamp = -1L

  fun clear() {
    samples.clear()
    timestamp = -1L
  }

  fun accept(time: Long, point: FloatArray?): FloatArray? {
    if (point == null || point.any { !it.isFinite() }) {
      clear()
      return null
    }
    if (time - timestamp > 200_000_000L || time < timestamp) clear()
    if (time != timestamp) {
      timestamp = time
      samples.addLast(point)
      if (samples.size > 6) samples.removeFirst()
    }
    if (samples.size < 6) return null
    val median = FloatArray(3) { axis ->
      val values = samples.map { it[axis] }.sorted()
      (values[2] + values[3]) / 2f
    }
    if (samples.any { p -> (0..2).any { kotlin.math.abs(p[it] - median[it]) > .025f } }) return null
    return median
  }
}

internal fun spanMetres(a: FloatArray, b: FloatArray): Double =
  Math.hypot((a[0] - b[0]).toDouble(), (a[2] - b[2]).toDouble())
