package studio.rakanws.mobile;

import java.util.*;

/** Native contract and renderer. Must accept every identifier published in src/studio/model.ts. */
final class FilmModel {

  static final LinkedHashMap<String, String> stages = new LinkedHashMap<>(),
    actors = new LinkedHashMap<>(),
    cams = new LinkedHashMap<>(),
    looks = new LinkedHashMap<>(),
    sounds = new LinkedHashMap<>();
  static final float[] NO_FILTER = null;

  static {
    stages.put("dunes", "وادي الكثبان");
    stages.put("gate", "بوابة الحجر");
    stages.put("night", "ليل الصحراء");
    stages.put("ruins", "الحارة المهدّمة");
    stages.put("souq", "سوق المساء");
    stages.put("oasis", "واحة الغروب");
    stages.put("roof", "سطح المدينة");
    actors.put("traveler", "المسافر");
    actors.put("merchant", "التاجر");
    looks.put("neutral", "محايد");
    looks.put("warm", "غروب نحاسي");
    looks.put("cold", "ليل أزرق");
    looks.put("desert", "رمال باهتة");
    looks.put("night", "نيلي عميق");
    looks.put("sunset", "غسق وردي");
    looks.put("sepia", "أثري مصفر");
    looks.put("mono", "أبيض وأسود");
    sounds.put("wind", "رياح الصحراء");
    sounds.put("score", "لحن الرحلة");
    sounds.put("rain", "مطر خفيف");
    sounds.put("crowd", "همس سوق");
    sounds.put("drums", "طبول حرب");
    sounds.put("night", "صمت الليل");
    sounds.put("silence", "صمت");
    cams.put("drift", "انسياب سينمائي");
    cams.put("push", "اقتراب بطيء");
    cams.put("pan", "تتبّع جانبي");
    cams.put("locked", "لقطة ثابتة");
    cams.put("pull", "تراجع كاشف");
    cams.put("crane_up", "رفع الكاميرا");
    cams.put("crane_down", "إنزال الكاميرا");
    cams.put("orbit_left", "دوران يسار");
    cams.put("orbit_right", "دوران يمين");
    cams.put("tilt_up", "ميل لأعلى");
    cams.put("tilt_down", "ميل لأسفل");
    cams.put("handheld", "محمولة مهتزة");
    cams.put("whip_pan", "مسح سريع");
    cams.put("push_left", "اقتراب من اليسار");
    cams.put("push_right", "اقتراب من اليمين");
    cams.put("rise", "صعود بطيء");
    cams.put("fall", "هبوط بطيء");
    cams.put("lateral_left", "انزلاق يسار");
    cams.put("lateral_right", "انزلاق يمين");
    cams.put("reveal", "كشف تدريجي");
    cams.put("settle", "استقرار ووصول");
    cams.put("dolly_zoom", "دوللي زوم");
    cams.put("swish", "عبور سريع");
    cams.put("hold", "ثبات مطوّل");
    cams.put("tilt_orbit", "دوران مائل");
    cams.put("creep", "زحف صامت");
    cams.put("panic", "اهتزاز ذعر");
    cams.put("glide", "انزلاق ناعم");
    cams.put("arc", "قوس نصف دائري");
    cams.put("over", "من فوق الكتف");
    cams.put("under", "من مستوى منخفض");
    cams.put("profile", "جانبية جانبية");
    cams.put("rear", "خلف الشخصية");
    cams.put("frontal", "مواجهة مباشرة");
    cams.put("zoom_out", "ابتعاد مفاجئ");
    cams.put("snap", "قطع كاميرا");
    cams.put("drift_up", "انسياب صاعد");
    cams.put("drift_down", "انسياب هابط");
    cams.put("sway", "تمايل بطيء");
    cams.put("scan", "مسح أفقي");
    cams.put("breath", "تنفّس الكادر");
    cams.put("earthquake", "اهتزاز أرضي");
  }

  final org.json.JSONObject json;
  final org.json.JSONArray shots;
  final Map<String, android.graphics.Bitmap> images;
  final android.graphics.Paint paint = new android.graphics.Paint(
    android.graphics.Paint.ANTI_ALIAS_FLAG |
      android.graphics.Paint.FILTER_BITMAP_FLAG
  );
  final android.graphics.Typeface type;

  FilmModel(
    String source,
    Map<String, android.graphics.Bitmap> assets,
    android.graphics.Typeface font
  ) throws Exception {
    if (source.length() > 250000) throw new Exception(
      "الملف أكبر من الحد المسموح"
    );
    json = new org.json.JSONObject(source);
    if (
      !json.getString("format").equals("rakan.film") ||
      json.getInt("version") != 2 ||
      json.getInt("fps") != 24
    ) throw new Exception("اختر ملف rakan.film من الإصدار 2");
    String aspect = json.optString("aspect", "scope");
    if (
      !Arrays.asList("scope", "wide", "portrait").contains(aspect)
    ) throw new Exception("نسبة الكادر غير معرّفة");
    String title = json.getString("title");
    if (title.trim().isEmpty() || title.length() > 100) throw new Exception(
      "اسم المشروع غير صالح"
    );
    shots = json.getJSONArray("shots");
    if (shots.length() < 1 || shots.length() > 30) throw new Exception(
      "الحد من لقطة واحدة إلى 30 لقطة"
    );
    Set<String> ids = new HashSet<>();
    for (int i = 0; i < shots.length(); i++) {
      org.json.JSONObject s = shots.getJSONObject(i);
      if (!ids.add(s.getString("id"))) throw new Exception("معرّف لقطة مكرر");
      if (
        s.getString("title").trim().isEmpty() ||
        s.getString("title").length() > 100
      ) throw new Exception("اسم لقطة غير صالح");
      if (!stages.containsKey(s.getString("stage"))) throw new Exception(
        "البيئة غير موجودة"
      );
      if (!cams.containsKey(s.getString("camera"))) throw new Exception(
        "حركة الكاميرا غير معرّفة"
      );
      number(s, "duration", 1, 120);
      number(s, "volume", 0, 1);
      number(s, "size", .08, .85);
      if (
        !Arrays.asList(24, 35, 50, 85).contains(s.getInt("lens"))
      ) throw new Exception("عدسة غير معرّفة");
      if (!sounds.containsKey(s.getString("sound"))) throw new Exception(
        "صوت غير معرّف"
      );
      if (
        !s.getString("actor").equals("none") &&
        !actors.containsKey(s.getString("actor"))
      ) throw new Exception("شخصية غير معروفة");
      if (
        !looks.containsKey(s.optString("look", "neutral"))
      ) throw new Exception("درجة لونية غير معروفة");
      if (s.getString("caption").length() > 160) throw new Exception(
        "النص أطول من 160 حرفًا"
      );
      org.json.JSONArray marks = s.getJSONArray("marks");
      if (marks.length() < 1 || marks.length() > 100) throw new Exception(
        "عدد علامات غير صالح"
      );
      double prev = -1;
      for (int j = 0; j < marks.length(); j++) {
        org.json.JSONObject m = marks.getJSONObject(j);
        double t = number(m, "t", 0, s.getDouble("duration"));
        if ((j == 0 && t != 0) || t <= prev) throw new Exception(
          "رتّب علامات الحركة بدءًا من صفر"
        );
        prev = t;
        number(m, "x", 0, 1);
        number(m, "y", 0, 1);
      }
    }
    images = assets;
    type = font;
  }

  static double number(
    org.json.JSONObject o,
    String k,
    double lo,
    double hi
  ) throws Exception {
    Object v = o.get(k);
    if (!(v instanceof Number)) throw new Exception("قيمة رقمية مطلوبة: " + k);
    double d = ((Number) v).doubleValue();
    if (!Double.isFinite(d) || d < lo || d > hi) throw new Exception(
      "قيمة خارج المجال: " + k
    );
    return d;
  }

  static String read(java.io.InputStream in) throws java.io.IOException {
    try (
      java.io.InputStream s = in;
      java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream()
    ) {
      byte[] a = new byte[8192];
      for (int n; (n = s.read(a)) != -1; ) {
        b.write(a, 0, n);
        if (b.size() > 250000) throw new java.io.IOException(
          "الملف أكبر من الحد المسموح"
        );
      }
      return b.toString("UTF-8");
    }
  }

  int frameWidth() {
    String a = json.optString("aspect", "scope");
    return a.equals("portrait") ? 1080 : 1920;
  }

  int frameHeight() {
    String a = json.optString("aspect", "scope");
    return a.equals("wide") ? 1080 : a.equals("portrait") ? 1920 : 810;
  }

  double duration() {
    return start(shots.length());
  }

  double start(int n) {
    double t = 0;
    for (int i = 0; i < n && i < shots.length(); i++) t += shots
      .optJSONObject(i)
      .optDouble("duration");
    return t;
  }

  int index(double t) {
    double s = 0;
    for (int i = 0; i < shots.length(); i++) {
      s += shots.optJSONObject(i).optDouble("duration");
      if (t < s) return i;
    }
    return shots.length() - 1;
  }

  /** Camera primitives shared with the web renderer for the published identifiers. */
  static float[] transform(org.json.JSONObject s, double t) {
    double dur = s.optDouble("duration"),
      u = Math.max(0, Math.min(1, Math.floor(t * 24) / 24 / dur)),
      e = u * u * (3 - 2 * u);
    String cam = s.optString("camera");
    int lens = s.optInt("lens");
    double lensScale =
      lens == 24 ? 1 : lens == 50 ? 1.16 : lens == 85 ? 1.43 : 1.035;
    double z = 1 + .07 * e,
      x = 0,
      y = 0,
      rot = 0;
    switch (cam) {
      case "push":
        z = 1 + .16 * e;
        break;
      case "pull":
        z = 1.16 - .16 * e;
        break;
      case "pan":
        z = 1.06;
        x = (e - .5) * .073;
        break;
      case "locked":
        z = 1;
        break;
      case "crane_up":
      case "rise":
        z = 1.04;
        y = .06 * e;
        break;
      case "crane_down":
      case "fall":
        z = 1.04;
        y = -.06 * e;
        break;
      case "tilt_up":
        y = .06 * e;
        break;
      case "tilt_down":
        y = -.06 * e;
        break;
      case "orbit_left":
      case "lateral_left":
        z = 1.05;
        x = -.06 * e;
        break;
      case "orbit_right":
      case "lateral_right":
        z = 1.05;
        x = .06 * e;
        break;
      case "handheld":
        z = 1.07;
        x = Math.sin(t * 2.3) * .006;
        y = Math.cos(t * 1.9) * .005;
        rot = Math.sin(t * 1.3) * .004;
        break;
      case "whip_pan":
      case "swish":
        z = 1.06;
        x = (u < .5 ? -1 : 1) * (1 - Math.abs(u - .5) * 2) * .1;
        break;
      case "push_left":
        z = 1 + .15 * e;
        x = -.05 * e;
        break;
      case "push_right":
        z = 1 + .15 * e;
        x = .05 * e;
        break;
      case "reveal":
        z = 1.12 - .12 * e;
        x = -.03 + .03 * e;
        break;
      case "settle":
        z = 1.05 - .05 * e;
        y = -.02 + .02 * e;
        break;
      case "zoom_out":
        z = 1.22 - .22 * e;
        break;
      case "hold":
        z = 1 + .02 * e;
        break;
      case "panic":
      case "earthquake":
        z = 1.1;
        x = Math.sin(t * 6.1) * .014;
        y = Math.cos(t * 5.3) * .012;
        rot = Math.sin(t * 4.2) * .008;
        break;
      case "glide":
      case "arc":
        z = 1.06;
        x = Math.sin(e * Math.PI) * .05;
        break;
      case "scan":
        z = 1.03;
        x = (e - .5) * .1;
        break;
      case "sway":
        z = 1.05;
        x = Math.sin(t * .9) * .018;
        break;
      case "breath":
        z = 1.02 + Math.sin(t * 1.1) * .006;
        break;
      default:
        z = 1 + .07 * e;
        x = (e - .5) * .022;
    }
    return new float[] {
      (float) (z * lensScale),
      (float) x,
      (float) y,
      (float) rot,
    };
  }

  static float[] point(org.json.JSONObject s, double t) {
    org.json.JSONArray a = s.optJSONArray("marks");
    org.json.JSONObject last = a.optJSONObject(0);
    for (int i = 1; i < a.length(); i++) {
      org.json.JSONObject m = a.optJSONObject(i);
      if (m.optDouble("t") > t) {
        double u = Math.min(
            1,
            Math.max(
              0,
              (t - last.optDouble("t")) /
                (m.optDouble("t") - last.optDouble("t"))
            )
          ),
          v = u * u * (3 - 2 * u);
        return new float[] {
          (float) (last.optDouble("x") +
            (m.optDouble("x") - last.optDouble("x")) * v),
          (float) (last.optDouble("y") +
            (m.optDouble("y") - last.optDouble("y")) * v),
        };
      }
      last = m;
    }
    return new float[] {
      (float) last.optDouble("x"),
      (float) last.optDouble("y"),
    };
  }

  void paint(android.graphics.Canvas c, int w, int h, double time) {
    int index = index(time);
    org.json.JSONObject s = shots.optJSONObject(index);
    double t = time - start(index);
    float[] v = transform(s, t);
    android.graphics.Bitmap bg = images.get(s.optString("stage"));
    paint.reset();
    paint.setAntiAlias(true);
    paint.setFilterBitmap(true);
    c.save();
    c.clipRect(0, 0, w, h);
    c.drawColor(0xff191818);
    c.translate(w * (.5f + v[1]), h * (.5f + v[2]));
    if (v[3] != 0) c.rotate((float) Math.toDegrees(v[3]), w / 2f, h / 2f);
    c.scale(v[0], v[0]);
    c.translate(-w / 2f, -h / 2f);
    float scale = Math.max(
        w / (float) bg.getWidth(),
        h / (float) bg.getHeight()
      ),
      bw = bg.getWidth() * scale,
      bh = bg.getHeight() * scale;
    paint.setColorFilter(lookFilter(s.optString("look", "neutral")));
    c.drawBitmap(
      bg,
      null,
      new android.graphics.RectF(
        (w - bw) / 2,
        (h - bh) / 2,
        (w + bw) / 2,
        (h + bh) / 2
      ),
      paint
    );
    if (!s.optString("actor").equals("none")) {
      android.graphics.Bitmap actor = images.get(s.optString("actor"));
      if (actor != null) {
        float[] p = point(s, t),
          prev = point(s, Math.max(0, t - 1 / 24.0));
        float speed = (float) Math.hypot(p[0] - prev[0], p[1] - prev[1]) * 24f;
        float bob =
          speed > .02f
            ? (float) Math.abs(Math.sin(t * 9.5)) *
              Math.min(.006f, speed * .09f) *
              h
            : 0;
        float ah = h * (float) s.optDouble("size"),
          aw = (ah * actor.getWidth()) / actor.getHeight();
        float x = w * p[0],
          y = h * p[1] + bob;
        paint.setColor(0x550f0c09);
        c.drawOval(
          new android.graphics.RectF(
            x - aw * .25f,
            y - ah * .017f,
            x + aw * .25f,
            y + ah * .018f
          ),
          paint
        );
        paint.setColor(-1);
        paint.setColorFilter(lookFilter(s.optString("look", "neutral")));
        c.drawBitmap(
          actor,
          null,
          new android.graphics.RectF(x - aw / 2, y - ah, x + aw / 2, y),
          paint
        );
        paint.setColorFilter(null);
      }
    }
    c.restore();
    String text = s.optString("caption");
    if (!text.isEmpty()) {
      paint.setColorFilter(null);
      paint.setTypeface(type);
      paint.setTextSize(h * .046f);
      paint.setTextAlign(android.graphics.Paint.Align.CENTER);
      float fit = paint.measureText(text);
      if (fit > w * .86f) paint.setTextScaleX((w * .86f) / fit);
      float tw = Math.min(w * .9f, paint.measureText(text) + h * .06f);
      paint.setColor(0xb0101012);
      c.drawRect((w - tw) / 2, h * .87f, (w + tw) / 2, h * .955f, paint);
      paint.setColor(-1);
      c.drawText(text, w / 2f, h * .925f, paint);
      paint.setTextScaleX(1);
    }
  }

  static android.graphics.ColorMatrixColorFilter lookFilter(String look) {
    float[] m;
    switch (look) {
      case "warm":
      case "sunset":
        m = new float[] {
          1.1f, 0, 0, 0, 12, 0, 1.02f, 0, 0, 4, 0, 0, .9f, 0, 0, 0, 0, 0, 1, 0,
        };
        break;
      case "cold":
      case "night":
        m = new float[] {
          .86f, 0, 0, 0, 0, 0, .95f, 0, 0, 6, 0, 0, 1.12f, 0, 14, 0, 0, 0, 1, 0,
        };
        break;
      case "desert":
        m = new float[] {
          1.08f, 0, 0, 0, 10, 0, 1.03f, 0, 0, 6, 0, 0, .9f, 0, 0, 0, 0, 0, 1, 0,
        };
        break;
      case "mono":
        m = new float[] {
          .33f, .33f, .33f, 0, 0, .33f, .33f, .33f, 0, 0, .33f, .33f, .33f, 0,
          0, 0, 0, 0, 1, 0,
        };
        break;
      case "sepia":
        m = new float[] {
          .39f, .77f, .19f, 0, 0, .35f, .69f, .17f, 0, 0, .27f, .53f, .13f, 0,
          0, 0, 0, 0, 1, 0,
        };
        break;
      default:
        return null;
    }
    return new android.graphics.ColorMatrixColorFilter(m);
  }

  static void mark(
    org.json.JSONObject s,
    double t,
    float x,
    float y
  ) throws org.json.JSONException {
    org.json.JSONArray a = s.getJSONArray("marks");
    if (a.length() >= 100) throw new org.json.JSONException(
      "وصلت إلى حد علامات الحركة"
    );
    List<org.json.JSONObject> list = new ArrayList<>();
    for (int i = 0; i < a.length(); i++) if (
      Math.abs(a.getJSONObject(i).getDouble("t") - t) > .015
    ) list.add(a.getJSONObject(i));
    list.add(
      new org.json.JSONObject()
        .put("t", t)
        .put("x", Math.max(.02, Math.min(.98, x)))
        .put("y", Math.max(.1, Math.min(.99, y)))
    );
    Collections.sort(list, (u, v) ->
      Double.compare(u.optDouble("t"), v.optDouble("t"))
    );
    s.put("marks", new org.json.JSONArray(list));
  }
}
