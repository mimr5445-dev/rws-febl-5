package studio.rakanws.mobile;

import android.app.*;
import android.content.*;
import android.content.res.AssetFileDescriptor;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import org.json.*;

/** Native Android editor: no WebView, browser, account, network or storage permission. */
public final class StudioActivity extends Activity {

  static final int BG = 0xff111214,
    PANEL = 0xff1b1c20,
    EDGE = 0xff34353a,
    ORANGE = 0xffff8045,
    WHITE = 0xfff3f1ee,
    MUTED = 0xffa6a4ac;
  Map<String, Bitmap> assets = new HashMap<>();
  Map<String, MediaPlayer> sounds = new HashMap<>();
  FilmModel f;
  Typeface type = Typeface.create("sans-serif", Typeface.NORMAL);
  LinearLayout root, body, rows;
  StageView stage;
  TextView clock, playButton, projectTitle, handButton;
  SeekBar seek;
  double time = 0,
    startTime = 0;
  long started = 0;
  boolean playing = false,
    hand = false,
    muted = false,
    programmatic = false;
  String sounding = "";
  int current = -1;
  int lastProgress = -1;
  volatile boolean cancelled = false;
  Thread writer;
  ArrayDeque<String> history = new ArrayDeque<>();

  int dp(float n) {
    return Math.round(n * getResources().getDisplayMetrics().density);
  }

  void msg(String s) {
    Toast.makeText(this, s, Toast.LENGTH_SHORT).show();
  }

  GradientDrawable shape(int color, int radius) {
    GradientDrawable g = new GradientDrawable();
    g.setColor(color);
    g.setCornerRadius(dp(radius));
    g.setStroke(dp(1), EDGE);
    return g;
  }

  TextView text(String t, int size, int col) {
    TextView v = new TextView(this);
    v.setText(t);
    v.setTextSize(size);
    v.setTypeface(type);
    v.setTextColor(col);
    v.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
    return v;
  }

  TextView button(String t, boolean accent, Runnable click) {
    TextView b = text(t, 13, accent ? BG : WHITE);
    b.setGravity(Gravity.CENTER);
    b.setBackground(shape(accent ? ORANGE : PANEL, 8));
    b.setPadding(dp(10), dp(7), dp(10), dp(7));
    b.setMinHeight(dp(40));
    b.setOnClickListener(v -> click.run());
    return b;
  }

  LinearLayout col() {
    LinearLayout b = new LinearLayout(this);
    b.setOrientation(LinearLayout.VERTICAL);
    return b;
  }

  LinearLayout row() {
    LinearLayout r = new LinearLayout(this);
    r.setGravity(Gravity.CENTER_VERTICAL);
    return r;
  }

  void add(LinearLayout l, View v) {
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
    lp.bottomMargin = dp(7);
    l.addView(v, lp);
  }

  void weight(LinearLayout l, View v) {
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(0, -2, 1);
    p.setMargins(dp(2), 0, dp(2), 0);
    l.addView(v, p);
  }

  @Override
  public void onCreate(Bundle saved) {
    super.onCreate(saved);
    getWindow().getDecorView().setSystemUiVisibility(5894);
    try {
      for (String n : new String[] { "dunes", "gate", "night", "traveler" })
        try (InputStream in = getAssets().open("frames/" + n + ".webp")) {
          assets.put(n, BitmapFactory.decodeStream(in));
        }
      String demo = FilmModel.read(getAssets().open("demo.json"));
      try {
        f = new FilmModel(
          getPreferences(0).getString("draft", demo),
          assets,
          type
        );
      } catch (Exception e) {
        f = new FilmModel(demo, assets, type);
      }
      for (String n : new String[] { "wind", "score" }) {
        MediaPlayer m = new MediaPlayer();
        try (
          AssetFileDescriptor fd = getAssets().openFd("sound/" + n + ".wav")
        ) {
          m.setDataSource(
            fd.getFileDescriptor(),
            fd.getStartOffset(),
            fd.getLength()
          );
          m.setLooping(true);
          m.prepare();
          sounds.put(n, m);
        }
      }
      setup();
    } catch (Exception e) {
      TextView error = text("تعذّر فتح الاستوديو: " + e.getMessage(), 16, WHITE);
      setContentView(error);
    }
  }

  void setup() {
    root = col();
    root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
    root.setBackgroundColor(BG);
    root.setPadding(dp(12), dp(8), dp(12), dp(4));
    root.setOnApplyWindowInsetsListener((v, i) -> {
      int top =
        Build.VERSION.SDK_INT >= 28 && i.getDisplayCutout() != null
          ? i.getDisplayCutout().getSafeInsetTop()
          : 0;
      root.setPadding(dp(12), Math.max(dp(8), top), dp(12), dp(4));
      return i;
    });
    setContentView(root);
    LinearLayout brand = row();
    TextView brandLabel = text("RAKAN  WS", 22, ORANGE);
    brandLabel.setTypeface(Typeface.DEFAULT_BOLD);
    weight(brand, brandLabel);
    brand.addView(text("CINEMATIC STUDIO   /   2.0", 10, MUTED));
    add(root, brand);
    ScrollView sc = new ScrollView(this);
    sc.setFillViewport(true);
    root.addView(sc, new LinearLayout.LayoutParams(-1, 0, 1));
    body = col();
    sc.addView(body);
    projectTitle = text(f.json.optString("title"), 26, WHITE);
    projectTitle.setTypeface(Typeface.DEFAULT_BOLD);
    projectTitle.setOnClickListener(v -> {
      pause();
      EditText ed = new EditText(this);
      ed.setText(f.json.optString("title"));
      new AlertDialog.Builder(this)
        .setTitle("اسم المشروع")
        .setView(ed)
        .setPositiveButton("حفظ", (d, w) -> {
          String n = ed.getText().toString().trim();
          if (n.isEmpty() || n.length() > 100) {
            msg("اختر اسمًا بين حرف واحد و100 حرف");
            return;
          }
          try {
            remember();
            f.json.put("title", n);
            persist();
            projectTitle.setText(n);
          } catch (Exception e) {
            msg(e.getMessage());
          }
        })
        .setNegativeButton("إلغاء", null)
        .show();
    });
    add(body, projectTitle);
    add(body, text("شاشة المعاينة   ·   24 FPS", 12, MUTED));
    stage = new StageView();
    body.addView(stage, new LinearLayout.LayoutParams(-1, dp(195)));
    seek = new SeekBar(this);
    seek.setMax((int) (f.duration() * 24));
    seek.setProgressTintList(
      android.content.res.ColorStateList.valueOf(ORANGE)
    );
    seek.setOnSeekBarChangeListener(
      new SeekBar.OnSeekBarChangeListener() {
        public void onStartTrackingTouch(SeekBar s) {
          pause();
        }

        public void onStopTrackingTouch(SeekBar s) {}

        public void onProgressChanged(SeekBar s, int n, boolean user) {
          if (user && !programmatic) {
            time = n / 24.;
            refresh();
          }
        }
      }
    );
    add(body, seek);
    LinearLayout controls = row();
    playButton = button("تشغيل", true, () -> toggle());
    weight(controls, playButton);
    handButton = button("تحريك الشخصية", false, () -> {
      pause();
      hand = !hand;
      handButton.setText(hand ? "اليد مفعّلة" : "تحريك الشخصية");
      msg(hand ? "المس الكادر لتسجيل موضع الشخصية" : "أوقف التحريك");
    });
    weight(controls, handButton);
    clock = text("", 12, ORANGE);
    clock.setGravity(Gravity.CENTER);
    weight(controls, clock);
    add(body, controls);
    LinearLayout tools = row();
    weight(
      tools,
      button("تصدير MP4", true, () ->
        create(13, "video/mp4", f.json.optString("title") + ".mp4")
      )
    );
    weight(tools, button("السيناريو", false, () -> editor()));
    weight(tools, button("ملفات المشروع", false, () -> files()));
    add(body, tools);
    add(body, text("قائمة اللقطات", 18, WHITE));
    rows = col();
    add(body, rows);
    LinearLayout more = row();
    weight(more, button("＋ إضافة لقطة", false, () -> chooseStage(true)));
    weight(more, button("تراجع", false, () -> undo()));
    add(body, more);
    add(body, text("محفوظ محليًا   ·   محرك Android الأصلي", 11, MUTED));
    current = -1;
    refresh();
  }

  class StageView extends View {

    RectF box = new RectF();

    StageView() {
      super(StudioActivity.this);
      setFocusable(true);
      setContentDescription(
        "معاينة الفيلم، اضغط لتسجيل موضع الشخصية عند تفعيل اليد"
      );
    }

    protected void onDraw(Canvas c) {
      super.onDraw(c);
      c.drawColor(0xff09090a);
      float w = getWidth(),
        h = (w * f.frameHeight()) / f.frameWidth();
      if (h > getHeight()) {
        h = getHeight();
        w = (h * f.frameWidth()) / f.frameHeight();
      }
      box.set(
        (getWidth() - w) / 2,
        (getHeight() - h) / 2,
        (getWidth() + w) / 2,
        (getHeight() + h) / 2
      );
      c.save();
      c.translate(box.left, box.top);
      f.paint(c, (int) w, (int) h, time);
      c.restore();
    }

    public boolean onTouchEvent(MotionEvent e) {
      if (!hand || !box.contains(e.getX(), e.getY())) return true;
      if (e.getAction() == MotionEvent.ACTION_UP) {
        try {
          int i = f.index(time);
          JSONObject s = f.shots.getJSONObject(i);
          if ("none".equals(s.optString("actor"))) {
            msg("اختر المسافر في خصائص اللقطة أولًا");
            return true;
          }
          double local = Math.round((time - f.start(i)) * 24) / 24.;
          float[] v = FilmModel.transform(s, local);
          float x =
              ((e.getX() - box.left) / box.width() - .5f - v[1]) / v[0] + .5f,
            y = ((e.getY() - box.top) / box.height() - .5f - v[2]) / v[0] + .5f;
          remember();
          FilmModel.mark(
            s,
            Math.min(s.optDouble("duration"), Math.max(0, local)),
            x,
            y
          );
          persist();
          invalidate();
          msg("سُجّل الموضع في السيناريو");
        } catch (Exception ex) {
          msg(ex.getMessage());
        }
      }
      return true;
    }
  }

  void persist() {
    getPreferences(0).edit().putString("draft", f.json.toString()).apply();
  }

  void remember() {
    if (history.size() >= 20) history.removeFirst();
    history.addLast(f.json.toString());
  }

  void undo() {
    pause();
    if (history.isEmpty()) {
      msg("لا توجد تعديلات للتراجع");
      return;
    }
    try {
      f = new FilmModel(history.removeLast(), assets, type);
      time = 0;
      persist();
      setup();
    } catch (Exception e) {
      msg(e.getMessage());
    }
  }

  void refresh() {
    programmatic = true;
    seek.setMax((int) Math.ceil(f.duration() * 24));
    seek.setProgress((int) Math.round(time * 24));
    programmatic = false;
    clock.setText(
      String.format(
        Locale.US,
        "%02d:%02d / %02d:%02d",
        (int) time / 60,
        (int) time % 60,
        (int) f.duration() / 60,
        (int) f.duration() % 60
      )
    );
    stage.invalidate();
    int i = f.index(time);
    if (current != i) {
      current = i;
      buildRows();
    }
    if (playing) audio(i);
  }

  void buildRows() {
    rows.removeAllViews();
    for (int i = 0; i < f.shots.length(); i++) {
      final int ix = i;
      JSONObject s = f.shots.optJSONObject(i);
      LinearLayout r = row();
      r.setPadding(dp(6), dp(5), dp(6), dp(5));
      r.setBackground(shape(i == current ? 0xff392b22 : PANEL, 7));
      ImageView image = new ImageView(this);
      image.setScaleType(ImageView.ScaleType.CENTER_CROP);
      image.setImageBitmap(assets.get(s.optString("stage")));
      r.addView(image, new LinearLayout.LayoutParams(dp(62), dp(38)));
      TextView name = text(
        "   " +
          String.format(Locale.US, "%02d", i + 1) +
          "   " +
          s.optString("title"),
        14,
        i == current ? ORANGE : WHITE
      );
      weight(r, name);
      r.addView(text(s.optDouble("duration") + "s  ", 12, MUTED));
      r.addView(button("···", false, () -> options(ix)));
      r.setOnClickListener(v -> {
        pause();
        time = f.start(ix);
        refresh();
      });
      add(rows, r);
    }
  }

  final Runnable tick = new Runnable() {
    public void run() {
      if (!playing) return;
      time = Math.min(
        f.duration(),
        Math.floor(
          (startTime + (SystemClock.elapsedRealtimeNanos() - started) / 1e9) *
            24
        ) / 24.
      );
      refresh();
      if (time >= f.duration()) {
        pause();
        return;
      }
      stage.postOnAnimation(this);
    }
  };

  void toggle() {
    if (playing) {
      pause();
      return;
    }
    if (time >= f.duration()) time = 0;
    hand = false;
    handButton.setText("تحريك الشخصية");
    playing = true;
    startTime = time;
    started = SystemClock.elapsedRealtimeNanos();
    playButton.setText("إيقاف مؤقت");
    tick.run();
  }

  void pause() {
    playing = false;
    if (stage != null) stage.removeCallbacks(tick);
    if (playButton != null) playButton.setText("تشغيل");
    for (MediaPlayer m : sounds.values()) if (m.isPlaying()) m.pause();
    sounding = "";
  }

  void audio(int i) {
    JSONObject s = f.shots.optJSONObject(i);
    String key = i + ":" + s.optString("sound");
    double local = time - f.start(i),
      dur = s.optDouble("duration");
    MediaPlayer m = sounds.get(s.optString("sound"));
    if (!key.equals(sounding)) {
      for (MediaPlayer other : sounds.values())
        if (other.isPlaying()) other.pause();
      sounding = key;
      if (m != null && !muted) {
        m.seekTo((int) (local * 1000) % m.getDuration());
        m.start();
      }
    }
    if (m != null) {
      float g = (float) (s.optDouble("volume") *
        .75 *
        Math.max(0, Math.min(1, Math.min(local / .25, (dur - local) / .5))));
      m.setVolume(muted ? 0 : g, muted ? 0 : g);
    }
  }

  void chooseStage(boolean add) {
    pause();
    new AlertDialog.Builder(this)
      .setTitle(add ? "إضافة بيئة كلقطة" : "تغيير البيئة")
      .setItems(FilmModel.stages.values().toArray(new String[0]), (d, n) -> {
        try {
          if (add && f.shots.length() >= 30) {
            msg("الحد 30 لقطة");
            return;
          }
          remember();
          if (add) {
            JSONObject s = new JSONObject(
              f.shots.getJSONObject(current).toString()
            );
            s.put("id", "s" + System.nanoTime())
              .put("stage", FilmModel.stages.keySet().toArray()[n])
              .put("title", FilmModel.stages.values().toArray()[n]);
            f.shots.put(s);
            time = f.start(f.shots.length() - 1);
          } else f.shots
            .getJSONObject(current)
            .put("stage", FilmModel.stages.keySet().toArray()[n]);
          persist();
          current = -1;
          refresh();
        } catch (Exception e) {
          msg(e.getMessage());
        }
      })
      .show();
  }

  void options(int n) {
    pause();
    time = f.start(n);
    refresh();
    new AlertDialog.Builder(this)
      .setTitle(f.shots.optJSONObject(n).optString("title"))
      .setItems(
        new String[] {
          "حركة الكاميرا",
          "العدسة",
          "البيئة",
          "الشخصية",
          "الدرجة اللونية",
          "الصوت",
          "تكرار اللقطة",
          "تقديم اللقطة",
          "حذف اللقطة",
        },
        (d, k) -> {
          JSONObject s = f.shots.optJSONObject(n);
          if (k == 0) new AlertDialog.Builder(this)
            .setItems(FilmModel.cams.values().toArray(new String[0]), (a, j) ->
              patch(s, "camera", FilmModel.cams.keySet().toArray()[j])
            )
            .show();
          else if (k == 1) new AlertDialog.Builder(this)
            .setItems(
              new String[] { "24 mm", "35 mm", "50 mm", "85 mm" },
              (a, j) -> patch(s, "lens", new int[] { 24, 35, 50, 85 }[j])
            )
            .show();
          else if (k == 2) chooseStage(false);
          else if (k == 3) new AlertDialog.Builder(this)
            .setItems(
              FilmModel.sounds.values().toArray(new String[0]),
              (a, j) ->
                patch(s, "sound", FilmModel.sounds.keySet().toArray()[j])
            )
            .show();
          else if (k == 3) new AlertDialog.Builder(this)
            .setItems(
              FilmModel.actors.values().toArray(new String[0]),
              (a, j) ->
                patch(s, "actor", FilmModel.actors.keySet().toArray()[j])
            )
            .show();
          else if (k == 4) new AlertDialog.Builder(this)
            .setItems(FilmModel.looks.values().toArray(new String[0]), (a, j) ->
              patch(s, "look", FilmModel.looks.keySet().toArray()[j])
            )
            .show();
          else if (k == 6) {
            try {
              if (f.shots.length() >= 30) {
                msg("الحد 30 لقطة");
                return;
              }
              remember();
              f.shots.put(
                new JSONObject(s.toString()).put("id", "s" + System.nanoTime())
              );
              persist();
              current = -1;
              refresh();
            } catch (Exception e) {
              msg(e.getMessage());
            }
          } else if (k == 7 && n > 0) {
            try {
              remember();
              JSONObject prev = f.shots.getJSONObject(n - 1);
              f.shots.put(n - 1, s);
              f.shots.put(n, prev);
              time = f.start(n - 1);
              persist();
              current = -1;
              refresh();
            } catch (Exception e) {
              msg(e.getMessage());
            }
          } else if (k == 8 && f.shots.length() > 1) new AlertDialog.Builder(
            this
          )
            .setMessage("حذف اللقطة؟")
            .setPositiveButton("حذف", (a, j) -> {
              remember();
              f.shots.remove(n);
              time = 0;
              persist();
              current = -1;
              refresh();
            })
            .setNegativeButton("إلغاء", null)
            .show();
        }
      )
      .show();
  }

  void patch(JSONObject obj, String k, Object v) {
    try {
      remember();
      obj.put(k, v);
      persist();
      current = -1;
      refresh();
    } catch (Exception e) {
      msg(e.getMessage());
    }
  }

  void editor() {
    pause();
    EditText ed = new EditText(this);
    ed.setTextDirection(View.TEXT_DIRECTION_LTR);
    ed.setGravity(Gravity.LEFT | Gravity.TOP);
    ed.setTypeface(Typeface.MONOSPACE);
    ed.setTextSize(12);
    ed.setSingleLine(false);
    ed.setMaxLines(18);
    try {
      ed.setText(f.json.toString(2));
    } catch (Exception ignored) {}
    AlertDialog a = new AlertDialog.Builder(this)
      .setTitle("محرر السيناريو")
      .setView(ed)
      .setPositiveButton("تطبيق", null)
      .setNegativeButton("إلغاء", null)
      .create();
    a.show();
    a.getButton(-1).setOnClickListener(v -> {
      try {
        FilmModel next = new FilmModel(ed.getText().toString(), assets, type);
        remember();
        f = next;
        time = 0;
        persist();
        a.dismiss();
        setup();
      } catch (Exception e) {
        ed.setError(e.getMessage());
      }
    });
  }

  void files() {
    pause();
    new AlertDialog.Builder(this)
      .setTitle("ملفات المشروع")
      .setItems(
        new String[] {
          "فتح سيناريو JSON",
          "حفظ نسخة JSON",
          "حفظ الإطار PNG",
          "تصدير MP4 مع الصوت",
          "دليل المخرج",
        },
        (d, k) -> {
          if (k == 0) {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT)
              .setType("*/*")
              .addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(i, 10);
          } else if (k == 1) create(
            11,
            "application/json",
            f.json.optString("title") + ".rakan.json"
          );
          else if (k == 2) create(12, "image/png", "rakan-frame.png");
          else if (k == 3) create(
            13,
            "video/mp4",
            f.json.optString("title") + ".mp4"
          );
          else create(14, "text/markdown", "rakan-director-v2.md");
        }
      )
      .show();
  }

  void create(int code, String mime, String name) {
    pause();
    startActivityForResult(
      new Intent(Intent.ACTION_CREATE_DOCUMENT)
        .addCategory(Intent.CATEGORY_OPENABLE)
        .setType(mime)
        .putExtra(Intent.EXTRA_TITLE, name),
      code
    );
  }

  @Override
  protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    if (result != RESULT_OK || data == null || data.getData() == null) return;
    Uri uri = data.getData();
    try {
      if (code == 10) {
        String raw = FilmModel.read(getContentResolver().openInputStream(uri));
        FilmModel next = new FilmModel(raw, assets, type);
        remember();
        f = next;
        time = 0;
        persist();
        setup();
        msg("فُتح المشروع");
      } else if (code == 13) export(uri);
      else try (
        OutputStream out = getContentResolver().openOutputStream(uri, "w")
      ) {
        if (out == null) throw new IOException("تعذّر فتح الملف");
        if (code == 11) out.write(f.json.toString(2).getBytes("UTF-8"));
        if (code == 12) {
          Bitmap b = Bitmap.createBitmap(
            f.frameWidth(),
            f.frameHeight(),
            Bitmap.Config.ARGB_8888
          );
          f.paint(new Canvas(b), f.frameWidth(), f.frameHeight(), time);
          b.compress(Bitmap.CompressFormat.PNG, 100, out);
          b.recycle();
        }
        if (code == 14) out.write(
          FilmModel.read(getAssets().open("director.md")).getBytes("UTF-8")
        );
        msg("تم حفظ الملف");
      }
    } catch (Exception e) {
      msg("تعذّر إكمال العملية: " + e.getMessage());
    }
  }

  void export(Uri uri) throws Exception {
    if (writer != null && writer.isAlive()) {
      msg("انتظر انتهاء عملية التصدير الحالية");
      return;
    }
    cancelled = false;
    lastProgress = -1;
    FilmModel snapshot = new FilmModel(f.json.toString(), assets, type);
    ProgressBar bar = new ProgressBar(
      this,
      null,
      android.R.attr.progressBarStyleHorizontal
    );
    bar.setMax(100);
    AlertDialog dialog = new AlertDialog.Builder(this)
      .setTitle("تصدير MP4 محليًا")
      .setMessage("جارٍ تركيب الصورة والصوت…")
      .setView(bar)
      .setCancelable(false)
      .setNegativeButton("إلغاء", (d, w) -> cancelled = true)
      .create();
    dialog.show();
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    writer = new Thread(() -> {
      String message;
      try {
        MovieWriter.write(
          this,
          snapshot,
          uri,
          new MovieWriter.Progress() {
            public boolean cancelled() {
              return cancelled;
            }

            public void post(int n) {
              if (n != lastProgress) {
                lastProgress = n;
                runOnUiThread(() -> {
                  bar.setProgress(n);
                  dialog.setMessage("تصدير الفيلم    " + n + "%");
                });
              }
            }
          }
        );
        message = "اكتمل تصدير الفيلم مع الصوت";
      } catch (Exception e) {
        message = cancelled
          ? "أُلغي التصدير"
          : "تعذّر التصدير: " + e.getMessage();
      }
      final String result = message;
      runOnUiThread(() -> {
        if (isDestroyed()) return;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        dialog.dismiss();
        msg(result);
      });
    });
    writer.start();
  }

  @Override
  protected void onPause() {
    super.onPause();
    pause();
    if (f != null) persist();
  }

  @Override
  protected void onDestroy() {
    cancelled = true;
    if (writer != null) writer.interrupt();
    pause();
    for (MediaPlayer m : sounds.values()) m.release();
    sounds.clear();
    super.onDestroy();
  }
}
