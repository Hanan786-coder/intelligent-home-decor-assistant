package expo.modules.roomcapture

import com.google.ar.core.ArCoreApk
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class RoomCaptureModule : Module() {
  private var picker: expo.modules.kotlin.Promise? = null
  override fun definition() = ModuleDefinition {
    Name("RoomCapture")
    AsyncFunction("pickFurniture") { promise: expo.modules.kotlin.Promise ->
      val activity = appContext.currentActivity
      if (activity == null || picker != null) promise.reject("BUSY","Picker unavailable",null)
      else {
        val intent = android.content.Intent(android.content.Intent.ACTION_GET_CONTENT).apply {
          type = "image/*"
          addCategory(android.content.Intent.CATEGORY_OPENABLE)
        }
        try {
          picker = promise
          activity.startActivityForResult(intent, 4871)
        } catch (ex: Exception) {
          picker = null
          promise.reject("PICKER","Cannot open gallery",ex)
        }
      }
    }.runOnQueue(Queues.MAIN)
    OnActivityResult { activity, result ->
      if (result.requestCode == 4871) {
        val pending = picker
        picker = null
        val uri = result.data?.data
        if (result.resultCode != android.app.Activity.RESULT_OK || uri == null) pending?.resolve()
        else Thread {
          try {
            val resolver = activity.contentResolver
            val opts = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
            resolver.openInputStream(uri)?.use { android.graphics.BitmapFactory.decodeStream(it,null,opts) }
            opts.inJustDecodeBounds = false
            while (maxOf(opts.outWidth,opts.outHeight)/opts.inSampleSize > 256) opts.inSampleSize *= 2
            val bitmap = resolver.openInputStream(uri)?.use { android.graphics.BitmapFactory.decodeStream(it,null,opts) }
              ?: throw IllegalArgumentException("Unsupported image")
            val resultMap = photoFeatures(bitmap)
            bitmap.recycle()
            pending?.resolve(resultMap)
          } catch(ex: Exception) { pending?.reject("PHOTO","Cannot read image",ex) }
        }.start()
      }
    }
    AsyncFunction("sound") { warning: Boolean ->
      val tone = android.media.ToneGenerator(android.media.AudioManager.STREAM_MUSIC, 40)
      tone.startTone(if (warning) android.media.ToneGenerator.TONE_PROP_NACK else android.media.ToneGenerator.TONE_PROP_ACK, 120)
      android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ tone.release() }, 220)
      true
    }

    /** "ready", "needs_install", "unsupported" or "checking" (try again shortly). */
    AsyncFunction("checkAvailability") {
      val ctx = appContext.reactContext ?: return@AsyncFunction "unsupported"
      val a = ArCoreApk.getInstance().checkAvailability(ctx)
      when {
        a.isTransient -> "checking"
        a == ArCoreApk.Availability.SUPPORTED_INSTALLED -> "ready"
        a.isSupported -> "needs_install"
        else -> "unsupported"
      }
    }

    /** Opens the Play Store page for Google Play Services for AR if needed. */
    AsyncFunction("requestInstall") {
      val activity = appContext.currentActivity ?: return@AsyncFunction "no_activity"
      when (ArCoreApk.getInstance().requestInstall(activity, true)) {
        ArCoreApk.InstallStatus.INSTALLED -> "installed"
        else -> "requested"
      }
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersForeground { RoomCaptureView.resumeAll() }
    OnActivityEntersBackground { RoomCaptureView.pauseAll() }

    View(RoomCaptureView::class) {
      Events("onFrameState")
      Prop("ceiling") { view: RoomCaptureView, enabled: Boolean -> view.ceiling = enabled }
      AsyncFunction("useRectangle") { view: RoomCaptureView -> view.useRectangle() }

      /** Record the point under the aiming dot. Returns the corner count, or -1 if the dot isn't on the floor. */
      AsyncFunction("addCorner") { view: RoomCaptureView -> view.addCorner() }
      AsyncFunction("undoCorner") { view: RoomCaptureView -> view.undoCorner() }
      AsyncFunction("resetCorners") { view: RoomCaptureView -> view.resetCorners() }
      /** Corners on the floor in ARCore world metres: [{ x, z }]. */
      AsyncFunction("getCorners") { view: RoomCaptureView -> view.getCorners() }
    }
  }
}
