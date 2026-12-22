package expo.modules.roomcapture

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.util.Log
import android.view.Surface
import com.google.ar.core.ArCoreApk
import com.google.ar.core.Camera
import com.google.ar.core.Config
import com.google.ar.core.Plane
import com.google.ar.core.Session
import com.google.ar.core.TrackingFailureReason
import com.google.ar.core.TrackingState
import com.google.ar.core.exceptions.CameraNotAvailableException
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10

/**
 * Camera view for measuring a room by its floor corners.
 *
 * ARCore tracks the phone and finds horizontal planes; the lowest one is the
 * floor. Every frame a ray from the screen centre (the aiming dot) is
 * intersected with the floor plane. "Add corner" stores that point. Corner
 * positions are projected back to the screen so JavaScript can draw the
 * outline, and a throttled state event drives the coaching text.
 *
 * Only geometry leaves this view; camera images are never stored.
 */
class RoomCaptureView(context: Context, appContext: AppContext) : ExpoView(context, appContext), GLSurfaceView.Renderer {
  override val shouldUseAndroidLayout = true

  private val onFrameState by EventDispatcher()

  private val surface = GLSurfaceView(context)
  private val background = BackgroundRenderer()
  private var session: Session? = null
  private var installRequested = false
  private var surfaceWidth = 1
  private var surfaceHeight = 1
  private var geometryDirty = true

  private val lock = Any()
  private val corners = mutableListOf<FloatArray>() // world x, y, z
  private val stableFloor = StableFloor()
  private var hitTime = 0L
  private var lastFrameTime = -1L
  private var lastHit: FloatArray? = null
  @Volatile var ceiling = false
  private val targetType get() = if (ceiling) Plane.Type.HORIZONTAL_DOWNWARD_FACING else Plane.Type.HORIZONTAL_UPWARD_FACING
  private var surfacePlane: Plane? = null
  private var guidance = ""
  private var floorY: Float? = null
  private val detector = OpeningDetector()
  private var lastDetection = 0L
  private var wallCount = 0
  private var autoCorners = emptyList<FloatArray>()
  // Intersect two pairs of opposite vertical planes around the camera.
  // Ignore small patches and require the dominant directions to agree within 10 degrees.
  private fun rectangle(planes: List<Plane>, camera: Camera, y: Float): List<FloatArray> {
    val axis = planes.maxByOrNull { it.extentX * it.extentZ }?.centerPose?.yAxis ?: return emptyList()
    val len = kotlin.math.hypot(axis[0],axis[2])
    if (len < .95f) return emptyList()
    val u = axis[0]/len; val v = axis[2]/len
    val eye = camera.pose
    val bounds = FloatArray(4)
    for (plane in planes) {
      val pose = plane.centerPose
      val normal = pose.yAxis
      val dx = pose.tx()-eye.tx(); val dz = pose.tz()-eye.tz()
      val alignment = kotlin.math.abs(u*normal[0]+v*normal[2])
      val side = when {
        alignment > .985f -> 0
        alignment < .17f -> 2
        else -> continue
      }
      val offset = if (side==0) u*dx+v*dz else -v*dx+u*dz
      val index = side + if(offset>0) 1 else 0
      if (kotlin.math.abs(offset) in .2f..10f && kotlin.math.abs(offset)>kotlin.math.abs(bounds[index])) bounds[index]=offset
    }
    if (bounds.any { it==0f } || bounds[1]-bounds[0]<1.5f || bounds[3]-bounds[2]<1.5f) return emptyList()
    fun point(a:Int,b:Int) = floatArrayOf(eye.tx()+u*bounds[a]-v*bounds[b],y,eye.tz()+v*bounds[a]+u*bounds[b])
    return listOf(point(0,2),point(1,2),point(1,3),point(0,3))
  }

  fun useRectangle(): Int = synchronized(lock) {
    if (corners.isEmpty() && autoCorners.size==4) corners.addAll(autoCorners)
    corners.size
  }
  private var lastEmit = 0L
  private var errorReason: String? = null

  private val viewMatrix = FloatArray(16)
  private val projMatrix = FloatArray(16)
  private val viewProj = FloatArray(16)

  init {
    surface.preserveEGLContextOnPause = true
    surface.setEGLContextClientVersion(2)
    surface.setEGLConfigChooser(8, 8, 8, 8, 16, 0)
    surface.setRenderer(this)
    surface.renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
    addView(surface, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  // ---------- Lifecycle ----------

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    live.add(this)
    resume()
  }

  override fun onDetachedFromWindow() {
    live.remove(this)
    pause()
    session?.close()
    session = null
    super.onDetachedFromWindow()
  }

  fun resume() {
    if (session == null) {
      try {
        val activity = appContext.currentActivity ?: return
        if (context.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
          errorReason = "camera_unavailable"
          emitError()
          return
        }
        when (ArCoreApk.getInstance().requestInstall(activity, !installRequested)) {
          ArCoreApk.InstallStatus.INSTALL_REQUESTED -> {
            installRequested = true
            return
          }
          else -> {}
        }
        val s = Session(context)
        val cfg = Config(s)
        cfg.planeFindingMode = Config.PlaneFindingMode.HORIZONTAL_AND_VERTICAL
        cfg.updateMode = Config.UpdateMode.LATEST_CAMERA_IMAGE
        cfg.focusMode = Config.FocusMode.AUTO
        s.configure(cfg)
        session = s
        geometryDirty = true
      } catch (e: Exception) {
        Log.w(TAG, "ARCore session failed", e)
        errorReason = "unsupported"
        emitError()
        return
      }
    }
    try {
      session?.resume()
      surface.onResume()
      errorReason = null
    } catch (e: CameraNotAvailableException) {
      errorReason = "camera_unavailable"
      session = null
      emitError()
    }
  }

  fun pause() {
    surface.onPause()
    synchronized(lock) { lastHit = null; stableFloor.clear() }
    session?.pause()
  }

  // ---------- Commands from JavaScript ----------

  fun addCorner(): Int = synchronized(lock) {
    val hit = lastHit ?: return -1
    if (android.os.SystemClock.elapsedRealtime() - hitTime > 250) return -1
    if (corners.lastOrNull()?.let { spanMetres(it, hit) < .05 } == true) return -1
    corners.add(hit.copyOf())
    lastHit = null
    stableFloor.clear()
    corners.size
  }

  fun undoCorner(): Int = synchronized(lock) {
    if (corners.isNotEmpty()) corners.removeAt(corners.size - 1)
    corners.size
  }

  fun resetCorners(): Int = synchronized(lock) {
    corners.clear()
    stableFloor.clear()
    lastHit = null
    0
  }

  fun getCorners(): List<Map<String, Double>> = synchronized(lock) {
    corners.map { mapOf("x" to it[0].toDouble(), "z" to it[2].toDouble()) }
  }

  // ---------- GL thread ----------

  override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
    GLES20.glClearColor(0f, 0f, 0f, 1f)
    background.createOnGlThread()
  }

  override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
    GLES20.glViewport(0, 0, width, height)
    surfaceWidth = width
    surfaceHeight = height
    geometryDirty = true
  }

  override fun onDrawFrame(gl: GL10?) {
    GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
    val s = session ?: return
    try {
      s.setCameraTextureName(background.textureId)
      if (geometryDirty) {
        s.setDisplayGeometry(displayRotation(), surfaceWidth, surfaceHeight)
        geometryDirty = false
      }
      val frame = s.update()
      background.draw(frame)
      val camera = frame.camera

      guidance = ""
      updateFloor(s,camera)
      val candidate = if (camera.trackingState == TrackingState.TRACKING) aimAtFloor(frame) else null
      val hit = synchronized(lock) {
        lastHit = stableFloor.accept(frame.timestamp, candidate)
        val nowMs = android.os.SystemClock.elapsedRealtime()
        if (frame.timestamp != lastFrameTime) {
          lastFrameTime = frame.timestamp
          hitTime = nowMs
        } else if (nowMs - hitTime > 250) {
          lastHit = null
          stableFloor.clear()
        }
        if (lastHit == null && candidate != null) guidance = "steady"
        lastHit
      }

      val now = System.currentTimeMillis()
      if (!ceiling && now-lastDetection > 420 && floorY != null && camera.trackingState == TrackingState.TRACKING) {
        lastDetection = now
        val points = synchronized(lock) { corners.map { it.copyOf() } }
        try { detector.observe(frame,points,floorY!!) } catch (ex: Exception) { Log.w(TAG,"Opening scan skipped",ex) }
      }
      if (now - lastEmit >= 66) {
        lastEmit = now
        emitState(camera, hit)
      }
    } catch (e: Throwable) {
      synchronized(lock) { lastHit = null; stableFloor.clear() }
      Log.w(TAG, "frame failed", e)
    }
  }

  /** The floor is the lowest tracked upward-facing plane bigger than 0.25 m². */
  private fun updateFloor(s: Session,camera: Camera) {
    val vertical = mutableListOf<Plane>()
    val reference = synchronized(lock) { corners.firstOrNull()?.get(1) }
    var selected: Plane? = null
    var level: Float? = null
    val direction = if (ceiling) 1f else -1f
    wallCount = 0
    for (p in s.getAllTrackables(Plane::class.java)) {
      if (p.trackingState != TrackingState.TRACKING || p.subsumedBy != null) continue
      if (p.type == Plane.Type.VERTICAL && p.extentX*p.extentZ > 0.6f) { wallCount++; vertical.add(p) }
      if (p.type != targetType || p.extentX * p.extentZ < .16f) continue
      val y = p.centerPose.ty()
      if ((y - camera.pose.ty()) * direction !in .25f..3.8f) continue
      if (reference != null && kotlin.math.abs(y - reference) > .05f) {
        guidance = "level"
        continue
      }
      if (level == null || (y - level) * direction > 0f) {
        level = y
        selected = p
      }
    }
    synchronized(lock) {
      // Refuse to switch levels halfway through a measurement.
      surfacePlane = selected
      floorY = level
      if (level != null) guidance = ""
      autoCorners = if (!ceiling && corners.isEmpty() && vertical.size>=4 && floorY!=null && camera.trackingState==TrackingState.TRACKING)
        rectangle(vertical,camera,floorY!!) else emptyList()
    }
  }

  // ARCore may stop mapping just short of a wall. Extrapolate only near
  // a measured boundary, never through a different tracked horizontal plane.
  private fun aimAtFloor(frame: com.google.ar.core.Frame): FloatArray? {
    val fy = floorY ?: return null
    val plane = surfacePlane ?: return null
    val pose = frame.camera.displayOrientedPose
    val axis = pose.zAxis
    if ((if (ceiling) -axis[1] else axis[1]) < .22f) {
      guidance = "angle"
      return null
    }
    val distance = (pose.ty() - fy) / axis[1]
    if (distance !in .25f..4.5f) {
      guidance = "range"
      return null
    }
    for (hit in frame.hitTest(surfaceWidth / 2f, surfaceHeight / 2f)) {
      val p = hit.trackable as? Plane ?: continue
      if (p.type != targetType || p.trackingState != TrackingState.TRACKING || !p.isPoseInPolygon(hit.hitPose)) continue
      if (kotlin.math.abs(hit.hitPose.ty() - fy) > .04f) {
        guidance = "level"
        return null
      }
      return hit.hitPose.translation
    }
    val point = floatArrayOf(pose.tx() - axis[0]*distance, fy, pose.tz() - axis[2]*distance)
    val local = plane.centerPose.inverse().transformPoint(point)
    val border = plane.polygon.duplicate()
    border.rewind()
    val polygon = FloatArray(border.remaining())
    border.get(polygon)
    if (!nearBoundary(local[0], local[2], polygon)) {
      guidance = "map"
      return null
    }
    guidance = "edge"
    return point
  }

  private fun displayRotation(): Int = display?.rotation ?: Surface.ROTATION_0

  // ---------- Events ----------

  private fun project(p: FloatArray): Map<String, Any> {
    val v = floatArrayOf(p[0], p[1], p[2], 1f)
    val out = FloatArray(4)
    Matrix.multiplyMV(out, 0, viewProj, 0, v, 0)
    if (out[3] <= 0f) return mapOf("x" to 0.0, "y" to 0.0, "visible" to false)
    val nx = out[0] / out[3]
    val ny = out[1] / out[3]
    val density = resources.displayMetrics.density
    val sx = (nx + 1f) / 2f * surfaceWidth / density
    val sy = (1f - ny) / 2f * surfaceHeight / density
    return mapOf("x" to sx.toDouble(), "y" to sy.toDouble(), "visible" to true)
  }

  private fun emitState(camera: Camera, hit: FloatArray?) {
    camera.getViewMatrix(viewMatrix, 0)
    camera.getProjectionMatrix(projMatrix, 0, 0.05f, 50f)
    Matrix.multiplyMM(viewProj, 0, projMatrix, 0, viewMatrix, 0)

    val snapshot = synchronized(lock) { corners.map { it.copyOf() } }
    val screenCorners = snapshot.map { project(it) }
    var live = -1.0
    if (hit != null && snapshot.isNotEmpty()) {
      val last = snapshot.last()
      live = spanMetres(hit, last)
    }
    val reason = when (camera.trackingFailureReason) {
      TrackingFailureReason.NONE -> "none"
      TrackingFailureReason.BAD_STATE -> "bad_state"
      TrackingFailureReason.INSUFFICIENT_LIGHT -> "insufficient_light"
      TrackingFailureReason.EXCESSIVE_MOTION -> "excessive_motion"
      TrackingFailureReason.INSUFFICIENT_FEATURES -> "insufficient_features"
      TrackingFailureReason.CAMERA_UNAVAILABLE -> "camera_unavailable"
      else -> "none"
    }
    val tracking = when (camera.trackingState) {
      TrackingState.TRACKING -> "tracking"
      TrackingState.PAUSED -> "paused"
      else -> "stopped"
    }
    val payload = mapOf(
      "tracking" to tracking,
      "guidance" to guidance,
      "surfaceType" to if (!ceiling && snapshot.size>=3 && tracking=="tracking") detector.surfaces.centre else "",
      "wallCount" to wallCount,
      "rectangle" to (autoCorners.size==4),
      "openings" to detector.results(),
      "reason" to reason,
      "floorFound" to (floorY != null),
      "hit" to (hit != null),
      "cornerCount" to snapshot.size,
      "corners" to screenCorners,
      "liveDistance" to live,
      "error" to (errorReason ?: ""),
    )
    post { onFrameState(payload) }
  }

  private fun emitError() {
    val payload = mapOf(
      "tracking" to "stopped",
      "reason" to "camera_unavailable",
      "floorFound" to false,
      "hit" to false,
      "cornerCount" to 0,
      "corners" to emptyList<Map<String, Any>>(),
      "liveDistance" to -1.0,
      "error" to (errorReason ?: "unsupported"),
    )
    post { onFrameState(payload) }
  }

  companion object {
    private const val TAG = "RoomCapture"
    private val live = mutableSetOf<RoomCaptureView>()
    fun resumeAll() = live.toList().forEach { it.resume() }
    fun pauseAll() = live.toList().forEach { it.pause() }
  }
}
