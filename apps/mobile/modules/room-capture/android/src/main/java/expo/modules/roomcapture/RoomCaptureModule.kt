package expo.modules.roomcapture

import com.google.ar.core.ArCoreApk
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class RoomCaptureModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RoomCapture")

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

      /** Record the point under the aiming dot. Returns the corner count, or -1 if the dot isn't on the floor. */
      AsyncFunction("addCorner") { view: RoomCaptureView -> view.addCorner() }
      AsyncFunction("undoCorner") { view: RoomCaptureView -> view.undoCorner() }
      AsyncFunction("resetCorners") { view: RoomCaptureView -> view.resetCorners() }
      /** Corners on the floor in ARCore world metres: [{ x, z }]. */
      AsyncFunction("getCorners") { view: RoomCaptureView -> view.getCorners() }
    }
  }
}
