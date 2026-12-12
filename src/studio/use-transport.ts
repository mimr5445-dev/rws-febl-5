"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { duration, limit, FPS, type Film } from "./model";
import { SoundBed } from "./sound";
export function useTransport(film: Film, onError: (m: string) => void) {
  const [time, setTime] = useState(0),
    [playing, setPlaying] = useState(false),
    [muted, setMuted] = useState(false),
    [starting, startState] = useState(false);
  const now = useRef(0),
    active = useRef(false),
    nonce = useRef(0),
    raf = useRef(0),
    audio = useRef<SoundBed | null>(null),
    silent = useRef(false);
  const pause = useCallback(() => {
    ++nonce.current;
    active.current = false;
    cancelAnimationFrame(raf.current);
    audio.current?.stop();
    setPlaying(false);
    startState(false);
  }, []);
  const seek = useCallback(
    (t: number) => {
      pause();
      now.current = limit(Math.round(t * FPS) / FPS, 0, duration(film));
      setTime(now.current);
    },
    [film, pause],
  );
  const play = async () => {
    if (active.current || starting) {
      pause();
      return;
    }
    const n = ++nonce.current;
    startState(true);
    const total = duration(film),
      offset = now.current >= total - 0.001 ? 0 : now.current;
    let soundReady = false;
    try {
      if (!audio.current) audio.current = new SoundBed();
      await audio.current.prepare();
      soundReady = true;
    } catch {
      onError("بدأت المعاينة بلا صوت؛ تعذّر تهيئة الصوت في هذا المتصفح.");
    }
    if (n !== nonce.current) return;
    const a = audio.current;
    if (a && soundReady) {
      a.mute(silent.current);
      a.play(film, offset);
    }
    const start =
      soundReady && a ? a.ctx.currentTime : performance.now() / 1000;
    active.current = true;
    startState(false);
    setPlaying(true);
    const tick = () => {
      if (!active.current) return;
      const clock =
        soundReady && a ? a.ctx.currentTime : performance.now() / 1000;
      const t = Math.min(
        total,
        Math.floor((offset + clock - start) * FPS) / FPS,
      );
      if (t !== now.current) {
        now.current = t;
        setTime(t);
      }
      if (t >= total) {
        pause();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    tick();
  };
  const mute = () => {
    silent.current = !silent.current;
    setMuted(silent.current);
    audio.current?.mute(silent.current);
  };
  useEffect(() => {
    const check = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      active.current = false;
      ++nonce.current;
      cancelAnimationFrame(raf.current);
      audio.current?.dispose();
      audio.current = null;
    };
  }, [pause]);
  return { time, playing, muted, starting, pause, seek, play, mute };
}
export type Transport = ReturnType<typeof useTransport>;
