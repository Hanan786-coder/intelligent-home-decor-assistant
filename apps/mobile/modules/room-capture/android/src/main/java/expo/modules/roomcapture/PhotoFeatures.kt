package expo.modules.roomcapture

import android.graphics.Bitmap
import android.graphics.Color
import kotlin.math.abs

/** Approximate a centred object on a plain backdrop. Return dimensions and colour only. */
internal fun photoFeatures(bitmap: Bitmap): Map<String,Double> {
  val w=bitmap.width
  val h=bitmap.height
  val backdrop=listOf(bitmap.getPixel(0,0),bitmap.getPixel(w-1,0),bitmap.getPixel(0,h-1),bitmap.getPixel(w-1,h-1))
  val red=backdrop.map { Color.red(it) }.average()
  val green=backdrop.map { Color.green(it) }.average()
  val blue=backdrop.map { Color.blue(it) }.average()
  var l=w; var r=0; var t=h; var b=0
  var rr=0.0; var gg=0.0; var bb=0.0; var count=0
  for(y in 0 until h) for(x in 0 until w) {
    val c=bitmap.getPixel(x,y)
    if(Color.alpha(c)<128 || abs(Color.red(c)-red)+abs(Color.green(c)-green)+abs(Color.blue(c)-blue)<80) continue
    l=minOf(l,x); r=maxOf(r,x); t=minOf(t,y); b=maxOf(b,y)
    rr+=Color.red(c); gg+=Color.green(c); bb+=Color.blue(c); count++
  }
  require(count>0.04*w*h && r>l && b>t)
  return mapOf("aspect" to (r-l).toDouble()/(b-t), "red" to rr/count, "green" to gg/count, "blue" to bb/count)
}
