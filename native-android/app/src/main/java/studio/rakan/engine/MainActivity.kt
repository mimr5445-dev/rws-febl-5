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
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.util.zip.ZipInputStream

class MainActivity : Activity() {
    private data class ImportedAsset(val model: File, val root: File)
    private data class AudioSource(val key: String, val label: String, val assetPath: String? = null, val filePath: String? = null)
    private data class BuiltInModel(val key: String, val label: String, val assetPath: String)
    private val builtInModels = listOf(
        BuiltInModel("prisma_human", "شخصية Prisma الهيكلية", "characters/prisma_human/model.gltf"),
        BuiltInModel("cozmo", "روبوت Cozmo المتحرك", "samples/cozmo/model.gltf"),
        BuiltInModel("earth", "مجسم الأرض", "samples/earth/model.gltf")
    )

    private lateinit var surface: GLSurfaceView
    private lateinit var status: TextView
    private var player: MediaPlayer? = null
    private var nativeStatusPinned = false
    private var audioSources: List<AudioSource> = emptyList()
    private var selectedAudio: AudioSource? = null
    private lateinit var soundButton: Button
    private lateinit var sourceButton: Button
    private lateinit var animationButton: Button
    private val handler = Handler(Looper.getMainLooper())
    private val updateStatus = object : Runnable {
        override fun run() {
            if (::surface.isInitialized && !nativeStatusPinned) {
                val message = nativeStatus()
                if (message.isNotBlank()) {
                    status.text = message
                    if (message.startsWith("تم تحميل") && ::animationButton.isInitialized) refreshAnimationControl(message)
                    if (message.startsWith("تم تحميل") || message.startsWith("تعذر")) nativeStatusPinned = true
                }
            }
            handler.postDelayed(this, 700)
        }
    }

    private external fun nativeLoadModel(path: String, assetRoot: String): Boolean
    private external fun nativeResize(width: Int, height: Int)
    private external fun nativeDraw()
    private external fun nativeRotate(deltaX: Float, deltaY: Float)
    private external fun nativeZoom(delta: Float)
    private external fun nativeResetCamera()
    private external fun nativeToggleAnimation(): Boolean
    private external fun nativeStatus(): String

    companion object {
        init { System.loadLibrary("rakan_engine") }
        private const val PICK_MODEL = 21
        private const val PICK_AUDIO = 22
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        refreshAudioSources()
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY

        surface = GLSurfaceView(this).apply {
            setEGLContextClientVersion(3)
            preserveEGLContextOnPause = true
            setRenderer(object : GLSurfaceView.Renderer {
                override fun onSurfaceCreated(gl: javax.microedition.khronos.opengles.GL10?, config: javax.microedition.khronos.egl.EGLConfig?) {
                    val preferences = getPreferences(MODE_PRIVATE)
                    val savedPath = preferences.getString("last_model_path", null)
                    val savedRoot = preferences.getString("last_model_root", null)
                    val savedModel = savedPath?.let { File(it) }
                    val savedDirectory = savedRoot?.let { File(it) }
                    var loaded = false
                    if (savedModel != null && savedDirectory != null && savedModel.isFile && savedDirectory.isDirectory) {
                        loaded = nativeLoadModel(savedModel.absolutePath, savedDirectory.absolutePath)
                    }
                    if (!loaded) {
                        val initial = File(filesDir, "prisma-human.gltf")
                        if (!initial.exists()) assets.open("characters/prisma_human/model.gltf").use { input -> initial.outputStream().use { output -> input.copyTo(output) } }
                        loaded = nativeLoadModel(initial.absolutePath, initial.parentFile?.absolutePath ?: filesDir.absolutePath)
                    }
                }
                override fun onSurfaceChanged(gl: javax.microedition.khronos.opengles.GL10?, width: Int, height: Int) = nativeResize(width, height)
                override fun onDrawFrame(gl: javax.microedition.khronos.opengles.GL10?) = nativeDraw()
            })
            renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
            var lastX = 0f
            var lastY = 0f
            var lastPinchDistance = 0f
            fun pinchDistance(event: MotionEvent): Float {
                val dx = event.getX(0) - event.getX(1)
                val dy = event.getY(0) - event.getY(1)
                return kotlin.math.sqrt(dx * dx + dy * dy)
            }
            setOnTouchListener { _, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> { lastX = event.x; lastY = event.y; true }
                    MotionEvent.ACTION_POINTER_DOWN -> {
                        if (event.pointerCount >= 2) lastPinchDistance = pinchDistance(event)
                        true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        if (event.pointerCount >= 2) {
                            val distance = pinchDistance(event)
                            if (lastPinchDistance > 0f) {
                                val delta = distance - lastPinchDistance
                                queueEvent { nativeZoom(delta) }
                            }
                            lastPinchDistance = distance
                        } else {
                            val dx = event.x - lastX; val dy = event.y - lastY
                            lastX = event.x; lastY = event.y
                            queueEvent { nativeRotate(dx, dy) }
                        }
                        true
                    }
                    MotionEvent.ACTION_POINTER_UP -> {
                        lastPinchDistance = 0f
                        val remaining = if (event.actionIndex == 0) 1 else 0
                        if (event.pointerCount > 1) { lastX = event.getX(remaining); lastY = event.getY(remaining) }
                        true
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        lastPinchDistance = 0f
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
        val importButton = Button(this).apply { text = "استيراد أصل 3D"; setOnClickListener { pickModel() } }
        soundButton = Button(this).apply { text = "تشغيل الصوت"; setOnClickListener { toggleSound(this) } }
        sourceButton = Button(this).apply { text = "الصوت: ${selectedAudio?.label ?: "رياح"}"; setOnClickListener { chooseAudioSource() } }
        val importSound = Button(this).apply { text = "استيراد ملف صوت"; setOnClickListener { pickAudio() } }
        val samplesButton = Button(this).apply { text = "نماذج جاهزة"; setOnClickListener { chooseBuiltInModel() } }
        animationButton = Button(this)
        animationButton.text = "إيقاف الحركة"
        animationButton.setOnClickListener {
            surface.queueEvent {
                val playing = nativeToggleAnimation()
                runOnUiThread { animationButton.text = if (playing) "إيقاف الحركة" else "تشغيل الحركة" }
            }
        }
        fileAndSound.addView(importButton)
        fileAndSound.addView(soundButton)
        actions.addView(fileAndSound)
        actions.addView(sourceButton)
        actions.addView(importSound)
        actions.addView(samplesButton)
        actions.addView(Button(this).apply {
            text = "إعادة ضبط الكاميرا"
            setOnClickListener { surface.queueEvent { nativeResetCamera() } }
        })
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
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("model/gltf-binary", "model/gltf+json", "application/zip", "application/x-zip-compressed", "application/octet-stream"))
        }
        startActivityForResult(intent, PICK_MODEL)
    }

    private fun pickAudio() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "audio/*"
        }
        startActivityForResult(intent, PICK_AUDIO)
    }

    private fun chooseBuiltInModel() {
        android.app.AlertDialog.Builder(this)
            .setTitle("اختر أصلًا من المكتبة")
            .setItems(builtInModels.map { it.label }.toTypedArray()) { _, index -> loadBuiltInModel(builtInModels[index]) }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun loadBuiltInModel(model: BuiltInModel) {
        try {
            val root = newImportDirectory("sample-${model.key}")
            val file = File(root, "model.gltf")
            assets.open(model.assetPath).use { input -> file.outputStream().use { output -> input.copyTo(output) } }
            loadImportedModel(ImportedAsset(file, root), model.label)
        } catch (error: Exception) {
            status.text = "تعذر تحميل الأصل: ${error.localizedMessage ?: "خطأ غير معروف"}"
        }
    }

    @Deprecated("Activity result API kept minimal for this native prototype")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (resultCode != RESULT_OK) return
        val uri: Uri = data?.data ?: return
        if (requestCode == PICK_AUDIO) {
            importAudio(uri)
            return
        }
        if (requestCode != PICK_MODEL) return
        try {
            val name = (contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                if (it.moveToFirst()) it.getString(0) else null
            } ?: "imported.glb").replace(Regex("[^A-Za-z0-9._-]"), "_")
            if (!name.endsWith(".glb", true) && !name.endsWith(".gltf", true) && !name.endsWith(".zip", true)) {
                status.text = "اختر GLB أو glTF أو حزمة ZIP كاملة"
                return
            }
            val importedModels = if (name.endsWith(".zip", true)) extractModelPackage(uri) else {
                val importDirectory = newImportDirectory("single-${System.currentTimeMillis()}")
                val file = File(importDirectory, name).also { target ->
                    contentResolver.openInputStream(uri)?.use { input -> target.outputStream().use { output -> input.copyTo(output) } }
                        ?: throw IllegalStateException("تعذر فتح الملف")
                }
                listOf(ImportedAsset(file, importDirectory))
            }
            if (importedModels.size == 1) {
                loadImportedModel(importedModels[0])
            } else {
                android.app.AlertDialog.Builder(this)
                    .setTitle("اختر ملف glTF من الحزمة")
                    .setItems(importedModels.map { it.model.relativeTo(it.root).path }.toTypedArray()) { _, index ->
                        loadImportedModel(importedModels[index])
                    }
                    .setNegativeButton("إلغاء", null)
                    .show()
            }
        } catch (error: Exception) {
            status.text = "تعذر استيراد الملف: ${error.localizedMessage ?: "خطأ غير معروف"}"
        }
    }

    private fun extractModelPackage(uri: Uri): List<ImportedAsset> {
        val root = newImportDirectory("package-${System.currentTimeMillis()}").canonicalFile
        var entries = 0
        var expandedBytes = 0L
        val buffer = ByteArray(32 * 1024)
        val source = contentResolver.openInputStream(uri) ?: throw IllegalStateException("تعذر فتح حزمة ZIP")
        ZipInputStream(BufferedInputStream(source)).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: break
                entries++
                if (entries > 1000) throw IllegalStateException("الحزمة تحتوي ملفات كثيرة جدًا")
                val outputFile = File(root, entry.name).canonicalFile
                if (outputFile.path != root.path && !outputFile.path.startsWith(root.path + File.separator)) {
                    throw IllegalStateException("الحزمة تحتوي مسارًا خارج مجلدها")
                }
                if (entry.isDirectory) {
                    if (!outputFile.mkdirs() && !outputFile.isDirectory) throw IllegalStateException("تعذر إنشاء مجلد داخل الحزمة")
                } else {
                    val parent = outputFile.parentFile ?: throw IllegalStateException("مسار ملف غير صالح")
                    if (!parent.mkdirs() && !parent.isDirectory) throw IllegalStateException("تعذر إنشاء مجلد الملفات")
                    BufferedOutputStream(outputFile.outputStream()).use { output ->
                        while (true) {
                            val count = zip.read(buffer)
                            if (count < 0) break
                            expandedBytes += count
                            if (expandedBytes > 200L * 1024L * 1024L) throw IllegalStateException("حجم الملفات بعد فك الضغط يتجاوز 200 ميغابايت")
                            output.write(buffer, 0, count)
                        }
                    }
                }
                zip.closeEntry()
            }
        }
        val models = root.walkTopDown().filter { it.isFile && (it.extension.equals("glb", true) || it.extension.equals("gltf", true)) }.toList()
        if (models.isEmpty()) throw IllegalStateException("لم أجد ملف GLB أو glTF داخل الحزمة")
        return models.sortedBy { it.relativeTo(root).path.lowercase() }.map { ImportedAsset(it, root) }
    }

    private fun newImportDirectory(name: String): File {
        val imports = File(filesDir, "model-imports")
        if (imports.exists() && !imports.deleteRecursively()) throw IllegalStateException("تعذر تنظيف الاستيراد السابق")
        val directory = File(imports, name)
        if (!directory.mkdirs() && !directory.isDirectory) throw IllegalStateException("تعذر تجهيز مجلد الاستيراد")
        return directory
    }

    private fun loadImportedModel(imported: ImportedAsset, label: String = imported.model.name) {
        status.text = "جارٍ تحميل $label…"
        surface.queueEvent {
            val loaded = nativeLoadModel(imported.model.absolutePath, imported.root.absolutePath)
            runOnUiThread {
                if (loaded) {
                    getPreferences(MODE_PRIVATE).edit()
                        .putString("last_model_path", imported.model.absolutePath)
                        .putString("last_model_root", imported.root.absolutePath)
                        .apply()
                }
                val engineMessage = nativeStatus()
                status.text = if (loaded) "$engineMessage — اسحب لتدوير العرض" else engineMessage
                if (loaded) refreshAnimationControl(engineMessage)
                nativeStatusPinned = true
            }
        }
    }

    private fun refreshAnimationControl(message: String) {
        if (!::animationButton.isInitialized) return
        val available = message.contains("، حركة ")
        animationButton.isEnabled = available
        animationButton.text = if (available) "إيقاف الحركة" else "لا توجد حركة"
    }

    private fun refreshAudioSources() {
        val labels = mapOf(
            "wind.wav" to "الرياح", "rain.wav" to "المطر", "city.wav" to "المدينة", "night.wav" to "أجواء الليل",
            "war_drums.wav" to "طبول مشهد خيالي", "epic_tension.wav" to "تشويق سينمائي",
            "desert_wind.wav" to "رياح الصحراء", "city_rain.wav" to "مطر المدينة",
            "market_ambience.wav" to "أجواء السوق", "night_crickets.wav" to "صراصير الليل"
        )
        val builtIn = listOf("audio/ambience", "audio/music").flatMap { folder ->
            assets.list(folder).orEmpty().filter { it.endsWith(".wav", true) }.map { name ->
                val path = "$folder/$name"
                AudioSource("asset:$path", "${labels[name] ?: name.substringBeforeLast('.')} (عينة)", assetPath = path)
            }
        }
        val imported = File(filesDir, "audio-imports").listFiles().orEmpty().filter { it.isFile }.map { file ->
            AudioSource("file:${file.absolutePath}", file.name.substringAfter('-', file.name), filePath = file.absolutePath)
        }
        audioSources = builtIn + imported
        val savedKey = getPreferences(MODE_PRIVATE).getString("selected_audio_source", null)
        selectedAudio = audioSources.firstOrNull { it.key == savedKey }
            ?: audioSources.firstOrNull { it.assetPath == "audio/ambience/wind.wav" }
            ?: audioSources.firstOrNull()
    }

    private fun chooseAudioSource() {
        if (audioSources.isEmpty()) return
        val selectedIndex = audioSources.indexOfFirst { it.key == selectedAudio?.key }
        android.app.AlertDialog.Builder(this)
            .setTitle("اختر مصدر الصوت")
            .setSingleChoiceItems(audioSources.map { it.label }.toTypedArray(), selectedIndex) { dialog, index ->
                selectedAudio = audioSources[index]
                getPreferences(MODE_PRIVATE).edit().putString("selected_audio_source", selectedAudio?.key).apply()
                player?.release()
                player = null
                sourceButton.text = "الصوت: ${selectedAudio?.label}"
                soundButton.text = "تشغيل الصوت"
                dialog.dismiss()
            }
            .setNegativeButton("إغلاق", null)
            .show()
    }

    private fun importAudio(uri: Uri) {
        status.text = "جارٍ نسخ ملف الصوت إلى المكتبة…"
        Thread {
            var target: File? = null
            try {
                val displayName = contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                    if (it.moveToFirst()) it.getString(0) else null
                } ?: "audio.wav"
                val extension = displayName.substringAfterLast('.', "").lowercase()
                if (extension !in setOf("wav", "mp3", "m4a", "ogg", "aac", "flac")) {
                    runOnUiThread { status.text = "الصيغ المدعومة: WAV وMP3 وM4A وOGG وAAC وFLAC" }
                    return@Thread
                }
                val directory = File(filesDir, "audio-imports")
                if (!directory.mkdirs() && !directory.isDirectory) throw IllegalStateException("تعذر تجهيز مكتبة الصوت")
                val existing = directory.listFiles().orEmpty().filter { it.isFile }
                if (existing.size >= 20) throw IllegalStateException("المكتبة محدودة بعشرين ملفًا صوتيًا")
                val existingBytes = existing.sumOf { it.length() }
                val safeName = displayName.replace(Regex("[^A-Za-z0-9._-]"), "_").takeLast(100)
                target = File(directory, "${System.currentTimeMillis()}-$safeName")
                val input = contentResolver.openInputStream(uri) ?: throw IllegalStateException("تعذر فتح ملف الصوت")
                input.use { source -> target!!.outputStream().use { output ->
                    val buffer = ByteArray(32 * 1024)
                    var total = 0L
                    while (true) {
                        val count = source.read(buffer)
                        if (count < 0) break
                        total += count
                        if (total > 100L * 1024L * 1024L) throw IllegalStateException("حجم الصوت يتجاوز 100 ميغابايت")
                        if (existingBytes + total > 250L * 1024L * 1024L) throw IllegalStateException("مكتبة الصوت تتجاوز 250 ميغابايت")
                        output.write(buffer, 0, count)
                    }
                } }
                val importedPath = target!!.absolutePath
                val importedName = target!!.name
                runOnUiThread {
                    refreshAudioSources()
                    selectedAudio = audioSources.firstOrNull { it.filePath == importedPath }
                    getPreferences(MODE_PRIVATE).edit().putString("selected_audio_source", selectedAudio?.key).apply()
                    player?.release()
                    player = null
                    sourceButton.text = "الصوت: ${selectedAudio?.label}"
                    soundButton.text = "تشغيل الصوت"
                    status.text = "أُضيف الملف الصوتي $importedName إلى المكتبة"
                }
            } catch (error: Exception) {
                target?.delete()
                runOnUiThread { status.text = "تعذر استيراد الصوت: ${error.localizedMessage ?: "خطأ غير معروف"}" }
            }
        }.start()
    }

    private fun toggleSound(button: Button) {
        if (player?.isPlaying == true) {
            player?.pause()
            button.text = "استئناف الصوت"
            return
        }
        try {
            if (player == null) {
                val source = selectedAudio ?: throw IllegalStateException("اختر ملفًا صوتيًا أولًا")
                player = MediaPlayer().apply {
                    if (source.assetPath != null) {
                        val descriptor = assets.openFd(source.assetPath)
                        setDataSource(descriptor.fileDescriptor, descriptor.startOffset, descriptor.length)
                        descriptor.close()
                    } else {
                        setDataSource(source.filePath ?: throw IllegalStateException("مسار الصوت غير صالح"))
                    }
                    isLooping = true
                    prepare()
                }
            }
            player?.start()
            button.text = "إيقاف الصوت"
        } catch (error: Exception) {
            status.text = "تعذر تشغيل ملف الصوت: ${error.localizedMessage}"
        }
    }

    override fun onPause() { super.onPause(); surface.onPause(); player?.pause(); if (::soundButton.isInitialized) soundButton.text = "استئناف الصوت" }
    override fun onResume() { super.onResume(); if (::surface.isInitialized) surface.onResume() }
    override fun onDestroy() { handler.removeCallbacks(updateStatus); player?.release(); player = null; super.onDestroy() }
}
