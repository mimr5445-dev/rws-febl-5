package studio.rakanws.mobile;

import android.content.Context;
import android.graphics.*;
import android.media.*;
import android.net.Uri;
import java.io.*;
import java.nio.*;
import java.util.*;
import org.json.*;

/** Offline timestamp-driven rendering. No screen capture, camera or microphone permissions. */
final class MovieWriter {

  interface Progress {
    void post(int percent);
    boolean cancelled();
  }

  static void guard(Progress p) throws IOException {
    if (
      p.cancelled() || Thread.currentThread().isInterrupted()
    ) throw new InterruptedIOException("أُلغي التصدير");
  }

  static void write(
    Context ctx,
    FilmModel f,
    Uri uri,
    Progress p
  ) throws Exception {
    File video = File.createTempFile("rakan-v", ".mp4", ctx.getCacheDir()),
      audio = File.createTempFile("rakan-a", ".m4a", ctx.getCacheDir()),
      out = File.createTempFile("rakan-out", ".mp4", ctx.getCacheDir());
    try {
      encode(ctx, f, video, false, p);
      encode(ctx, f, audio, true, p);
      guard(p);
      MediaMuxer mux = new MediaMuxer(
        out.getPath(),
        MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4
      );
      MediaExtractor ve = new MediaExtractor(),
        ae = new MediaExtractor();
      try {
        ve.setDataSource(video.getPath());
        ae.setDataSource(audio.getPath());
        int vt = mux.addTrack(ve.getTrackFormat(0)),
          at = mux.addTrack(ae.getTrackFormat(0));
        ve.selectTrack(0);
        ae.selectTrack(0);
        mux.start();
        ByteBuffer buf = ByteBuffer.allocateDirect(4 * 1024 * 1024);
        MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
        while (ve.getSampleTime() >= 0 || ae.getSampleTime() >= 0) {
          guard(p);
          boolean isV =
            ve.getSampleTime() >= 0 &&
            (ae.getSampleTime() < 0 ||
              ve.getSampleTime() <= ae.getSampleTime());
          MediaExtractor e = isV ? ve : ae;
          buf.clear();
          int count = e.readSampleData(buf, 0);
          if (count < 0) break;
          info.set(
            0,
            count,
            e.getSampleTime(),
            (e.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0
              ? MediaCodec.BUFFER_FLAG_KEY_FRAME
              : 0
          );
          mux.writeSampleData(isV ? vt : at, buf, info);
          e.advance();
        }
        mux.stop();
      } finally {
        mux.release();
        ve.release();
        ae.release();
      }
      guard(p);
      try (
        InputStream in = new FileInputStream(out);
        OutputStream os = ctx.getContentResolver().openOutputStream(uri, "w")
      ) {
        if (os == null) throw new IOException("تعذّر فتح ملف الإخراج");
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) != -1; ) os.write(b, 0, n);
      }
      p.post(100);
    } finally {
      video.delete();
      audio.delete();
      out.delete();
    }
  }

  static short[] samples(Context c, String name) throws IOException {
    try (
      InputStream in = c.getAssets().open("sound/" + name + ".wav");
      ByteArrayOutputStream out = new ByteArrayOutputStream()
    ) {
      byte[] a = new byte[16384];
      for (int n; (n = in.read(a)) != -1; ) out.write(a, 0, n);
      byte[] data = out.toByteArray();
      short[] s = new short[(data.length - 44) / 2];
      ByteBuffer.wrap(data, 44, data.length - 44)
        .order(ByteOrder.LITTLE_ENDIAN)
        .asShortBuffer()
        .get(s);
      return s;
    }
  }

  static void encode(
    Context ctx,
    FilmModel f,
    File file,
    boolean audio,
    Progress progress
  ) throws Exception {
    final int w = f.frameWidth() < f.frameHeight() ? 720 : 1280,
      h = w == 720 ? 1280 : f.frameHeight() == 1080 ? 720 : 544,
      rate = 22050;
    final String mime = audio
      ? MediaFormat.MIMETYPE_AUDIO_AAC
      : MediaFormat.MIMETYPE_VIDEO_AVC;
    MediaCodec codec = MediaCodec.createEncoderByType(mime);
    MediaMuxer mux = null;
    Bitmap frame = null;
    try {
      MediaFormat format;
      if (audio) {
        format = MediaFormat.createAudioFormat(mime, rate, 1);
        format.setInteger(
          MediaFormat.KEY_AAC_PROFILE,
          MediaCodecInfo.CodecProfileLevel.AACObjectLC
        );
        format.setInteger(MediaFormat.KEY_BIT_RATE, 96000);
        format.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 4096);
      } else {
        format = MediaFormat.createVideoFormat(mime, w, h);
        format.setInteger(
          MediaFormat.KEY_COLOR_FORMAT,
          MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible
        );
        format.setInteger(MediaFormat.KEY_BIT_RATE, 4500000);
        format.setInteger(MediaFormat.KEY_FRAME_RATE, 24);
        format.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2);
      }
      codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
      codec.start();
      mux = new MediaMuxer(
        file.getPath(),
        MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4
      );
      final int total = (int) Math.ceil(f.duration() * (audio ? rate : 24));
      int n = 0,
        track = -1;
      boolean inDone = false,
        outDone = false;
      MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
      int[] rgb = audio ? null : new int[w * h];
      byte[] yrow = audio ? null : new byte[w];
      frame = audio ? null : Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
      Canvas canvas = audio ? null : new Canvas(frame);
      short[] wind = audio ? samples(ctx, "wind") : null,
        score = audio ? samples(ctx, "score") : null;
      long last = android.os.SystemClock.elapsedRealtime();
      while (!outDone) {
        guard(progress);
        if (!inDone) {
          int in = codec.dequeueInputBuffer(10000);
          if (in >= 0) {
            last = android.os.SystemClock.elapsedRealtime();
            long pts = (n * 1000000L) / (audio ? rate : 24);
            if (n >= total) {
              codec.queueInputBuffer(
                in,
                0,
                0,
                pts,
                MediaCodec.BUFFER_FLAG_END_OF_STREAM
              );
              inDone = true;
            } else if (audio) {
              ByteBuffer b = codec.getInputBuffer(in);
              b.clear();
              b.order(ByteOrder.LITTLE_ENDIAN);
              int count = Math.min(total - n, Math.min(1024, b.capacity() / 2));
              int si = f.index(n / (double) rate);
              double st = f.start(si);
              JSONObject s = f.shots.optJSONObject(si);
              for (int j = 0; j < count; j++) {
                double t = (n + j) / (double) rate;
                if (
                  t >= st + s.optDouble("duration") && si < f.shots.length() - 1
                ) {
                  st += s.optDouble("duration");
                  s = f.shots.optJSONObject(++si);
                }
                double local = t - st,
                  dur = s.optDouble("duration"),
                  fade = Math.min(
                    1,
                    Math.min(
                      local / Math.min(.25, dur * .18),
                      (dur - local) / Math.min(.5, dur * .25)
                    )
                  );
                String name = s.optString("sound");
                short[] src = name.equals("score") ? score : wind;
                short sample = name.equals("silence")
                  ? 0
                  : src[Math.max(0, (int) (local * rate)) % src.length];
                b.putShort(
                  (short) (sample *
                    s.optDouble("volume") *
                    .75 *
                    Math.max(0, fade))
                );
              }
              codec.queueInputBuffer(in, 0, count * 2, pts, 0);
              n += count;
            } else {
              f.paint(canvas, w, h, n / 24.0);
              frame.getPixels(rgb, 0, w, 0, 0, w, h);
              Image image = codec.getInputImage(in);
              if (image == null) throw new IOException(
                "لا يدعم المرمّز في هذا الجهاز إدخال صور YUV. يمكنك تصدير السيناريو من الهاتف وتسجيله في نسخة الويب."
              );
              try {
                Image.Plane[] planes = image.getPlanes();
                ByteBuffer y = planes[0].getBuffer(),
                  u = planes[1].getBuffer(),
                  v = planes[2].getBuffer();
                for (int row = 0; row < h; row++) {
                  for (int col = 0; col < w; col++) {
                    int c = rgb[row * w + col],
                      r = (c >> 16) & 255,
                      g = (c >> 8) & 255,
                      b = c & 255;
                    yrow[col] = (byte) (((66 * r + 129 * g + 25 * b + 128) >>
                      8) +
                      16);
                    if ((row & 1) == 0 && (col & 1) == 0) {
                      int ur =
                          (row / 2) * planes[1].getRowStride() +
                          (col / 2) * planes[1].getPixelStride(),
                        vr =
                          (row / 2) * planes[2].getRowStride() +
                          (col / 2) * planes[2].getPixelStride();
                      u.put(
                        ur,
                        (byte) (((-38 * r - 74 * g + 112 * b + 128) >> 8) + 128)
                      );
                      v.put(
                        vr,
                        (byte) (((112 * r - 94 * g - 18 * b + 128) >> 8) + 128)
                      );
                    }
                  }
                  y.position(row * planes[0].getRowStride());
                  y.put(yrow);
                }
              } finally {
                image.close();
              }
              codec.queueInputBuffer(in, 0, (w * h * 3) / 2, pts, 0);
              n++;
            }
            progress.post(audio ? 90 + (8 * n) / total : (90 * n) / total);
          }
        }
        int ix = codec.dequeueOutputBuffer(info, inDone ? 10000 : 0);
        if (ix == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          track = mux.addTrack(codec.getOutputFormat());
          mux.start();
        } else if (ix >= 0) {
          last = android.os.SystemClock.elapsedRealtime();
          if (
            (info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 &&
            info.size > 0
          ) {
            ByteBuffer ob = codec.getOutputBuffer(ix);
            ob.position(info.offset);
            ob.limit(info.offset + info.size);
            if (track < 0) throw new IOException("تنسيق إخراج غير متاح");
            mux.writeSampleData(track, ob, info);
          }
          outDone = (info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0;
          codec.releaseOutputBuffer(ix, false);
        }
        if (
          android.os.SystemClock.elapsedRealtime() - last > 20000
        ) throw new IOException("المرمّز لا يستجيب. لم يُحفظ فيديو ناقص.");
      }
      mux.stop();
      codec.stop();
    } finally {
      codec.release();
      if (mux != null) mux.release();
      if (frame != null) frame.recycle();
    }
  }
}
