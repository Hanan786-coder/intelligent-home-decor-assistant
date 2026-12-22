package expo.modules.roomcapture

fun main() {
  val filter = StableFloor()
  val start = floatArrayOf(0f, 0f, 0f)
  val end = floatArrayOf(.3048f, 0f, 0f)
  var t = 0L
  repeat(8) { check(filter.accept(t, start) == null) }
  fun next(p: FloatArray?): FloatArray? = filter.accept(++t * 33_000_000L, p)
  repeat(12) { check(next(if (it % 2 == 0) end else floatArrayOf(1.7f,0f,0f)) == null) }
  filter.clear()
  repeat(5) { check(next(end) == null) }
  check(kotlin.math.abs(spanMetres(start, next(end)!!) * 100 - 30.48) < .001)
  check(next(floatArrayOf(1.7f, 0f, 0f)) == null)
  check(next(end) != null)
  check(next(null) == null)
  check(next(end) == null)
  val poly = floatArrayOf(0f,0f, 2f,0f, 2f,2f, 0f,2f)
  check(nearBoundary(2.2f, 1f, poly))
  check(nearBoundary(-.2f, -.2f, poly))
  check(!nearBoundary(2.4f, 1f, poly))
  check(!nearBoundary(2.3f, 2.3f, poly))
  check(!nearBoundary(0f, 0f, floatArrayOf()))
  println("Stable floor tests passed")
}
