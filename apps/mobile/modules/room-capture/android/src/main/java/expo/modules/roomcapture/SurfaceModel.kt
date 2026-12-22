package expo.modules.roomcapture

import android.media.Image
import com.google.ar.core.Coordinates2d
import com.google.ar.core.Frame
import kotlin.math.*

/**
 * Online, four-class Gaussian segmentation at 64x96. Ray intersections give
 * noisy labels for fitting a per-frame colour model. Refine ambiguous edge
 * pixels using nearby class priors and observed luminance. Neither the image
 * nor the model is persisted. Unobserved areas remain unknown.
 */
internal class SurfaceModel {
  private val width = 64
  private val height = 96
  private val pixels = width*height
  private val grid = FloatArray(2*pixels) { i ->
    if (i%2==0) ((i/2)%width+.5f)/width else ((i/2)/width+.5f)/height
  }
  private val uv = FloatArray(grid.size)
  private val seeds = IntArray(pixels)
  private val luma = IntArray(pixels)
  private val mask = IntArray(pixels)
  private val names = arrayOf("", "floor", "wall", "door", "window")
  var centre = ""
    private set

  fun infer(frame: Frame, image: Image, points: List<FloatArray>, floor: Float,
            opening: (Int,Float,Float)->Int) {
    centre = ""
    if (points.size !in 3..32) return
    frame.transformCoordinates2d(Coordinates2d.VIEW_NORMALIZED,grid,Coordinates2d.IMAGE_PIXELS,uv)
    val camera=frame.camera
    val intrinsics=camera.imageIntrinsics
    val f=intrinsics.focalLength
    val c=intrinsics.principalPoint
    val pose=camera.pose
    val origin=pose.translation
    val right=pose.xAxis; val up=pose.yAxis; val back=pose.zAxis
    val plane=image.planes[0]
    val buffer=plane.buffer
    val count=IntArray(5); val mean=DoubleArray(5); val variance=DoubleArray(5)
    val lengths=FloatArray(points.size) { i ->
      val a=points[i]; val b=points[(i+1)%points.size]
      hypot(b[0]-a[0],b[2]-a[2])
    }
    seeds.fill(0)
    for (i in seeds.indices) {
      val u=uv[i*2]; val v=uv[i*2+1]
      if (u.toInt() !in 0 until image.width || v.toInt() !in 0 until image.height) continue
      val sx=(u-c[0])/f[0]; val sy=(c[1]-v)/f[1]
      val dx=right[0]*sx+up[0]*sy-back[0]
      val dy=right[1]*sx+up[1]*sy-back[1]
      val dz=right[2]*sx+up[2]*sy-back[2]
      var near=if (dy < -.01f) (floor-origin[1])/dy else Float.POSITIVE_INFINITY
      var label=if (near in .1f..10f) 1 else 0
      for (j in points.indices) {
        val a=points[j]; val b=points[(j+1)%points.size]
        val ex=b[0]-a[0]; val ez=b[2]-a[2]
        val det=dx*ez-dz*ex
        if (abs(det)<.0001f) continue
        val ax=a[0]-origin[0]; val az=a[2]-origin[2]
        val t=(ax*ez-az*ex)/det
        if (t<=.1f || t>=near) continue
        val fraction=(ax*dz-az*dx)/det
        if (fraction !in 0f..1f) continue
        near=t
        val y=origin[1]+dy*t-floor
        label=if (y in 0f..2.75f) opening(j,fraction*lengths[j],y) else 0
      }
      if (label==0) continue
      val lum=buffer.get(v.toInt()*plane.rowStride+u.toInt()*plane.pixelStride).toInt() and 255
      luma[i]=lum; seeds[i]=label
      count[label]++; mean[label]+=lum.toDouble(); variance[label]+=(lum*lum).toDouble()
    }
    for (k in 1..4) if (count[k]>0) {
      mean[k]=mean[k]/count[k]
      variance[k]=max(144.0,variance[k]/count[k]-mean[k]*mean[k])
    }
    seeds.copyInto(mask)
    val neighbours=intArrayOf(-width,-1,1,width)
    for (i in width until pixels-width) {
      if (seeds[i]==0 || i%width==0 || i%width==width-1) continue
      fun cost(k:Int):Double {
        val delta=luma[i]-mean[k]
        return ln(variance[k])+delta*delta/variance[k]
      }
      var best=cost(seeds[i])
      for (d in neighbours) {
        val k=seeds[i+d]
        if (k==0 || k==seeds[i]) continue
        val loss=cost(k)+1.4
        if (loss<best) { best=loss; mask[i]=k }
      }
    }
    centre=names[mask[height/2*width+width/2]]
  }
}
