package expo.modules.roomcapture

import com.google.ar.core.Frame
import com.google.ar.core.exceptions.NotYetAvailableException
import kotlin.math.*

/**
 * Rectify each measured wall onto a 5 cm grid. Fit a luminance distribution
 * to the dominant wall surface, then classify contiguous outliers by their
 * dimensions and floor contact. Only repeated observations are suggested.
 * No camera buffers survive a frame.
 */
internal class OpeningDetector {
  private data class Region(val wall: Int, val start: Int, val end: Int, val bottom: Int, val top: Int) {
    var hits = 1
    var last = 0
    val door get() = bottom <= 4
    fun export() = mapOf(
      "wallIndex" to wall, "kind" to if (door) "door" else "window",
      "offset" to start * .05, "width" to (end-start+1)*.05,
      "height" to (top+1-(if (door) 0 else bottom))*.05,
      "sill" to if (door) 0.0 else bottom*.05
    )
  }
  val surfaces = SurfaceModel()
  private val tracks = mutableListOf<Region>()
  private var tick = 0
  private var previous = emptyList<FloatArray>()
  fun results() = tracks.filter { it.hits >= 3 }.map { it.export() }

  fun observe(frame: Frame, points: List<FloatArray>, floor: Float) {
    if (previous.size != points.size || points.indices.any { !points[it].contentEquals(previous[it]) }) {
      // A new corner replaces the provisional closing segment.
      tracks.removeAll { it.wall >= min(previous.size,points.size)-1 ||
        !points[it.wall].contentEquals(previous[it.wall]) ||
        !points[it.wall+1].contentEquals(previous[it.wall+1]) }
      previous = points
    }
    if (points.size < 2) return
    tick++
    tracks.removeAll { it.hits < 3 && tick-it.last > 6 }
    val camera = frame.camera
    val model = camera.imageIntrinsics
    val f = model.focalLength
    val centre = model.principalPoint
    val pose = camera.pose.inverse()
    val image = try { frame.acquireCameraImage() } catch (_: NotYetAvailableException) { return }
    try {
      val yPlane = image.planes[0]
      val buffer = yPlane.buffer
      for (i in points.indices) {
        if (i == points.lastIndex && points.size < 3) break
        val a = points[i]
        val b = points[(i+1)%points.size]
        val cols = (hypot(b[0]-a[0],b[2]-a[2])*20).toInt()
        if (cols !in 13..400) continue
        val origin = pose.transformPoint(floatArrayOf(a[0],floor,a[2]))
        val step = pose.rotateVector(floatArrayOf((b[0]-a[0])/cols,0f,(b[2]-a[2])/cols))
        val up = pose.rotateVector(floatArrayOf(0f,.05f,0f))
        val grid = IntArray(cols*55) { -1 }
        for (k in grid.indices) {
          val x = k%cols + .5f
          val y = k/cols + .5f
          val depth = -(origin[2]+x*step[2]+y*up[2])
          if (depth < .35f) continue
          val u = (centre[0] + f[0]*(origin[0]+x*step[0]+y*up[0])/depth).toInt()
          val v = (centre[1] - f[1]*(origin[1]+x*step[1]+y*up[1])/depth).toInt()
          if (u in 0 until image.width && v in 0 until image.height)
            grid[k] = buffer.get(v*yPlane.rowStride + u*yPlane.pixelStride).toInt() and 255
        }
        classify(i, cols, grid)
      }
      surfaces.infer(frame,image,points,floor) { wall,x,y ->
        val region=tracks.firstOrNull { it.wall==wall && it.hits>=3 && x*20>=it.start && x*20<it.end+1 &&
          (it.door || y*20>=it.bottom) && y*20<it.top+1 }
        if (region==null) 2 else if (region.door) 3 else 4
      }
    } finally { image.close() }
  }

  private fun classify(wall: Int, cols: Int, grid: IntArray) {
    val hist = IntArray(32)
    var visible = 0
    for (v in grid) if (v >= 0) { hist[v/8]++; visible++ }
    if (visible < 450) return
    val mode = hist.indices.maxByOrNull { hist[it] }!! * 8 + 4
    var n = 0
    var variance = 0.0
    for (v in grid) if (v >= 0 && abs(v-mode)<32) {
      n++
      variance += (v-mode)*(v-mode)
    }
    val threshold = max(34.0, 3*sqrt(variance/n))
    val mask = BooleanArray(grid.size) { grid[it]>=0 && abs(grid[it]-mode)>threshold }
    val queue = IntArray(grid.size)
    for (start in mask.indices) {
      if (!mask[start]) continue
      val bright = grid[start] > mode
      var head = 0
      var tail = 0
      var left = cols; var right = 0; var bottom = 55; var top = 0
      fun add(k: Int) {
        if (k in mask.indices && mask[k] && (grid[k]>mode)==bright) {
          mask[k]=false
          queue[tail++]=k
        }
      }
      add(start)
      while (head < tail) {
        val k = queue[head++]
        val x=k%cols; val y=k/cols
        left=min(left,x); right=max(right,x); bottom=min(bottom,y); top=max(top,y)
        if (x>0) add(k-1)
        if (x<cols-1) add(k+1)
        add(k-cols); add(k+cols)
      }
      val w=right-left+1; val h=top-bottom+1
      if (left==0 || right==cols-1 || top>=54 || tail < .66*w*h) continue
      if (bottom<=4) {
        if (w !in 12..33 || top !in 34..49 || h < w) continue
      } else if (bottom !in 7..32 || w !in 10..61 || h !in 9..38 || top<24) continue
      val mid=(left+right)/2
      if (grid[top*cols+mid+cols]<0 || (bottom>0 && grid[(bottom-1)*cols+mid]<0)) continue
      val row=(top+bottom)/2*cols
      if (grid[row+left-1]<0 || grid[row+right+1]<0) continue
      val match=tracks.firstOrNull { it.wall==wall && it.start<=right && it.end>=left }
      if (match==null) tracks.add(Region(wall,left,right,bottom,top).also { it.last=tick })
      else if (match.last!=tick && abs(match.start-left)<=3 && abs(match.end-right)<=3 &&
        abs(match.bottom-bottom)<=3 && abs(match.top-top)<=3) { match.hits++; match.last=tick }
    }
  }
}
