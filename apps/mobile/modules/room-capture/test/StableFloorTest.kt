package expo.modules.roomcapture

fun main() {
  val filter = StableFloor()
  val start = floatArrayOf(0f, 0f, 0f)
  val end = floatArrayOf(.3048f, 0f, 0f)
  var t = 0L
  repeat(8) { check(filter.accept(t, start) == null) }
  fun next(p: FloatArray?): FloatArray? = filter.accept(++t * 33_000_000L, p)
  repeat(12) { check(next(if (it % 2 == 0) end else floatArrayOf(1.7f,0f,0f)) == null) }
  repeat(5) { check(next(end) == null) }
  check(kotlin.math.abs(spanMetres(start, next(end)!!) * 100 - 30.48) < .001)
  check(next(null) == null)
  check(next(end) == null)
  println("Stable floor tests passed")
}
