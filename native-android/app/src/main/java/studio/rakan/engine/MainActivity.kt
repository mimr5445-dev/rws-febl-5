package studio.rakan.nativeapp

import android.app.Activity
import android.content.Intent
import android.media.MediaPlayer
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import android.opengl.GLSurfaceView
import java.io.File

class MainActivity : Activity() {
    private lateinit var surface: GLSurfaceView
    private lateinit var status: TextView
    private var player: MediaPlayer? = null
    private val handler = Handler(Looper.getMainLooper())
    private val updateStatus = object : Runnable {
        override fun run() {
            if (::surface.isInitialized) {
                val message = nativeStatus()
                if (message.isNotBlank()) status.text = message
            }
            handler.postDelayed(this, 700)
        }
    }

    private external fun nativeLoadModel(path: String): Boolean
    private external fun nativeResize(width: Int, height: Int)
    private external fun nativeDraw()
    private external fun nativeRotate(deltaX: Float, deltaY: Float)
    private external fun nativeToggleAnimation(): Boolean
    private external fun nativeStatus(): String

    companion object {
        init { System.loadLibrary("rakan_engine") }
        private const val PICK_MODEL = 21
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY

        surface = GLSurfaceView(this).apply {
            setEGLContextClientVersion(3)
            preserveEGLContextOnPause = true
            setRenderer(object : GLSurfaceView.Renderer {
                override fun onSurfaceCreated(gl: javax.microedition.khronos.opengles.GL10?, config: javax.microedition.khronos.egl.EGLConfig?) {
                    val initial = File(filesDir, "prisma-human.gltf")
                    if (!initial.exists()) assets.open("characters/prisma_human/model.gltf").use { input -> initial.outputStream().use { output -> input.copyTo(output) } }
                    nativeLoadModel(initial.absolutePath)
                }
                override fun onSurfaceChanged(gl: javax.microedition.khronos.opengles.GL10?, width: Int, height: Int) = nativeResize(width, height)
                override fun onDrawFrame(gl: javax.microedition.khronos.opengles.GL10?) = nativeDraw()
            })
            renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
            var lastX = 0f
            var lastY = 0f
            setOnTouchListener { _, event ->
                when (event.action) {
                    MotionEvent.ACTION_DOWN -> { lastX = event.x; lastY = event.y; true }
                    MotionEvent.ACTION_MOVE -> {
                        val dx = event.x - lastX; val dy = event.y - lastY
                        lastX = event.x; lastY = event.y
                        queueEvent { nativeRotate(dx, dy) }
                        true
                    }
                    else -> true
                }
            }
        }

        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            setPadding(18, 18, 18, 12)
            background = android.graphics.drawable.GradientDrawable().apply {
                setColor(0xCC101820.toInt())
                cornerRadius = 24f
            }
        }
        status = TextView(this).apply {
            text = "جارٍ تحميل الشخصية ثلاثية الأبعاد…"
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 15f
            gravity = Gravity.CENTER
        }
        val actions = LinearLayout(this).apply { gravity = Gravity.CENTER; orientation = LinearLayout.VERTICAL }
        val fileAndSound = LinearLayout(this).apply { gravity = Gravity.CENTER; orientation = LinearLayout.HORIZONTAL }
        val importButton = Button(this).apply { text = "استيراد GLB / glTF"; setOnClickListener { pickModel() } }
        val sound = Button(this).apply { text = "تشغيل صوت الرياح"; setOnClickListener { toggleSound(this) } }
        val animationButton = Button(this).apply {
            text = "إيقاف الحركة"
            setOnClickListener {
                surface.queueEvent {
                    val playing = nativeToggleAnimation()
                    runOnUiThread { animationButton.text = if (playing) "إيقاف الحركة" else "تشغيل الحركة" }
                }
            }
        }
        fileAndSound.addView(importButton)
        fileAndSound.addView(sound)
        actions.addView(fileAndSound)
        actions.addView(animationButton)
        panel.addView(status)
        panel.addView(actions)

        val root = android.widget.FrameLayout(this)
        root.addView(surface, android.widget.FrameLayout.LayoutParams(-1, -1))
        root.addView(panel, android.widget.FrameLayout.LayoutParams(-1, -2, Gravity.TOP))
        setContentView(root)
        handler.post(updateStatus)
    }

    private fun pickModel() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("model/gltf-binary", "model/gltf+json", "application/octet-stream"))
        }
        startActivityForResult(intent, PICK_MODEL)
    }

    @Deprecated("Activity result API kept minimal for this native prototype")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != PICK_MODEL || resultCode != RESULT_OK) return
        val uri: Uri = data?.data ?: return
        try {
            val name = (contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                if (it.moveToFirst()) it.getString(0) else null
            } ?: "imported.glb").replace(Regex("[^A-Za-z0-9._-]"), "_")
            if (!name.endsWith(".glb", true) && !name.endsWith(".gltf", true)) {
                status.text = "اختر ملف GLB أو glTF"
                return
            }
            val dest = File(filesDir, "imported-$name")
            contentResolver.openInputStream(uri)?.use { input -> dest.outputStream().use { output -> input.copyTo(output) } }
                ?: throw IllegalStateException("تعذر فتح الملف")
            surface.queueEvent {
                val loaded = nativeLoadModel(dest.absolutePath)
                runOnUiThread { status.text = if (loaded) "تم تحميل $name — اسحب لتدوير العرض" else nativeStatus() }
            }
        } catch (error: Exception) {
            status.text = "تعذر استيراد الملف: ${error.localizedMessage ?: "خطأ غير معروف"}"
        }
    }

    private fun toggleSound(button: Button) {
        if (player?.isPlaying == true) {
            player?.pause()
            button.text = "تشغيل صوت الرياح"
            return
        }
        try {
            if (player == null) {
                val descriptor = assets.openFd("audio/ambience/wind.wav")
                player = MediaPlayer().apply {
                    setDataSource(descriptor.fileDescriptor, descriptor.startOffset, descriptor.length)
                    isLooping = true
                    prepare()
                }
                descriptor.close()
            }
            player?.start()
            button.text = "إيقاف صوت الرياح"
        } catch (error: Exception) {
            status.text = "تعذر تشغيل ملف الصوت: ${error.localizedMessage}"
        }
    }

    override fun onPause() { super.onPause(); surface.onPause(); player?.pause() }
    override fun onResume() { super.onResume(); if (::surface.isInitialized) surface.onResume() }
    override fun onDestroy() { handler.removeCallbacks(updateStatus); player?.release(); player = null; super.onDestroy() }
}
