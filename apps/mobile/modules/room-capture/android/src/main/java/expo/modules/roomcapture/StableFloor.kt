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
    // One bad frame should not disable a steady hand for another six frames.
    // Never accept a jump in the newest sample, even with a stable history.
    fun close(p: FloatArray) = (0..2).all { kotlin.math.abs(p[it] - median[it]) <= .025f }
    if (!close(point) || samples.count { close(it) } < 5) return null
    return median
  }
}

internal fun spanMetres(a: FloatArray, b: FloatArray): Double =
  Math.hypot((a[0] - b[0]).toDouble(), (a[2] - b[2]).toDouble())

// Distance to the closest point of any edge in the plane's local XZ coordinates.
internal fun nearBoundary(x: Float, z: Float, polygon: FloatArray): Boolean {
  if (polygon.size < 6 || polygon.size % 2 != 0) return false
  for (i in polygon.indices step 2) {
    val j = (i + 2) % polygon.size
    val dx = polygon[j] - polygon[i]
    val dz = polygon[j+1] - polygon[i+1]
    val ax = x - polygon[i]
    val az = z - polygon[i+1]
    val fraction = ((ax*dx + az*dz) / (dx*dx + dz*dz).coerceAtLeast(1e-8f)).coerceIn(0f,1f)
    if (kotlin.math.hypot(ax - fraction*dx, az - fraction*dz) <= .35f) return true
  }
  return false
}
