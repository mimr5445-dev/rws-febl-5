import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createRequire, Module } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url); process.env.NODE_PATH = resolve("node_modules"); Module._initPaths();
class FakeParam {
  value = 0; events = [];
  setValueAtTime(value, time) { this.value = value; this.events.push(["set", value, time]); return this; }
  linearRampToValueAtTime(value, time) { this.value = value; this.events.push(["linear", value, time]); return this; }
  exponentialRampToValueAtTime(value, time) { this.value = value; this.events.push(["exponential", value, time]); return this; }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(["target", value, time, constant]); return this; }
  cancelScheduledValues(time) { this.events.push(["cancel", time]); return this; }
}
class FakeNode {
  connections = []; disconnected = false;
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.disconnected = true; this.connections = []; }
}
class FakeGain extends FakeNode { gain = new FakeParam(); }
class FakeStereoPanner extends FakeNode { pan = new FakeParam(); }
class FakePanner extends FakeNode {
  positionX = new FakeParam(); positionY = new FakeParam(); positionZ = new FakeParam();
  panningModel = "HRTF"; distanceModel = "inverse"; refDistance = 1; maxDistance = 100; rolloffFactor = 1;
  setPosition(x, y, z) { this.positionX.value = x; this.positionY.value = y; this.positionZ.value = z; }
}
class FakeSource extends FakeNode {
  buffer = null; loop = false; playbackRate = new FakeParam(); onended = null; startAt = null; offset = 0; stopAt = null; ended = false;
  constructor(context) { super(); this.context = context; }
  start(when = 0, offset = 0) { this.startAt = when; this.offset = offset; this.context.sources.add(this); }
  stop(when = this.context.currentTime) { this.stopAt = when; this.context.sources.add(this); this.context.flush(); }
  end() { if (this.ended) return; this.ended = true; this.onended?.(); }
}
class FakeListener {
  positionX = new FakeParam(); positionY = new FakeParam(); positionZ = new FakeParam();
  forwardX = new FakeParam(); forwardY = new FakeParam(); forwardZ = new FakeParam();
  upX = new FakeParam(); upY = new FakeParam(); upZ = new FakeParam();
  setPosition() {} setOrientation() {}
}
class FakeContext {
  currentTime = 0; state = "running"; destination = new FakeNode(); listener = new FakeListener(); sources = new Set();
  createGain() { return new FakeGain(); }
  createStereoPanner() { return new FakeStereoPanner(); }
  createPanner() { return new FakePanner(); }
  createBufferSource() { return new FakeSource(this); }
  async resume() { this.state = "running"; }
  async close() { this.state = "closed"; }
  tick(seconds) { this.currentTime += seconds; this.flush(); }
  flush() {
    for (const source of [...this.sources]) {
      const naturalEnd = !source.loop && source.startAt !== null && this.currentTime >= source.startAt + (source.buffer.duration - source.offset) / (source.playbackRate.value || 1);
      if ((source.stopAt !== null && this.currentTime >= source.stopAt) || naturalEnd) { source.end(); this.sources.delete(source); }
    }
  }
}

const temp = mkdtempSync(join(tmpdir(), "rws-audio-system-"));
try {
  const bundle = join(temp, "audio-system.cjs");
  buildSync({ entryPoints: [resolve("src/motion/asset-system/index.ts")], bundle: true, platform: "node", format: "cjs", outfile: bundle, external: ["three", "three/addons/loaders/GLTFLoader.js"] });
  const THREE = require("three");
  const { AssetError, createAudioManagers, AudioTimeline, validateManifest } = require(bundle);
  const schemaBundle = join(temp, "motion-schema.cjs");
  buildSync({ entryPoints: [resolve("src/motion/schema.ts")], bundle: true, platform: "node", format: "cjs", outfile: schemaBundle, external: ["three"] });
  const { validateMotionScenario, PRESET_SCENARIOS } = require(schemaBundle);
  const legacyScenario = JSON.parse(JSON.stringify(PRESET_SCENARIOS[0]));
  assert.equal(validateMotionScenario(JSON.stringify(legacyScenario)).ok, true, "legacy projects without an audio timeline remain valid");
  const validTimelineScenario = { ...legacyScenario, audioTimeline: [{ id: "clip_1", assetId: "test_music", bus: "music", startTime: 0, endTime: 2, volume: 0.8, fadeIn: 0.2 }] };
  const parsedTimeline = validateMotionScenario(JSON.stringify(validTimelineScenario));
  assert.equal(parsedTimeline.ok, true, "validated real-file timeline clips parse");
  assert.equal(parsedTimeline.scenario.audioTimeline[0].assetId, "test_music");
  assert.equal(validateMotionScenario(JSON.stringify({ ...legacyScenario, audioTimeline: [{ ...validTimelineScenario.audioTimeline[0], position: [1, 2, 3] }] })).ok, false, "music cannot be spatialized");
  assert.equal(validateMotionScenario(JSON.stringify({ ...legacyScenario, audioTimeline: [{ ...validTimelineScenario.audioTimeline[0], loop: "yes" }] })).ok, false, "loop must be boolean");
  const catalog = new Map();
  const bufferFor = (duration = 10) => ({ duration, numberOfChannels: 2, sampleRate: 48000 });
  const add = (id, type, duration = 10, extra = {}) => catalog.set(id, { kind: "audio", id, asset: { id, type, path: `audio/${type}/${id}.wav`, name_ar: id, source: "test fixture", license: "test only", ...extra }, buffer: bufferFor(duration) });
  add("epic_tension", "music"); add("war_drums", "music");
  for (const id of ["footstep", "footstep_run", "punch", "kick", "gunshot", "gunshot_heavy", "cannon", "missile", "explosion", "glass", "recoil", "flare"]) add(id, "sfx");
  add("dialogue_rashid", "voice"); add("desert_wind", "ambience"); add("broken_buffer", "sfx", 0);
  let loadCounts = new Map(), releaseCounts = new Map(), cache = new Map();
  const central = {
    async load(id) {
      if (cache.has(id)) return cache.get(id);
      loadCounts.set(id, (loadCounts.get(id) ?? 0) + 1);
      const item = catalog.get(id);
      if (!item) throw new AssetError({ code: "ASSET_NOT_FOUND", reason: "fixture absent", asset: { id } });
      cache.set(id, item); return item;
    },
    release(id) { releaseCounts.set(id, (releaseCounts.get(id) ?? 0) + 1); cache.delete(id); },
  };
  const fakeContext = new FakeContext();
  const character = new THREE.Group();
  const { audioLoader, audioManager, musicManager, sfxManager, voiceManager, ambienceManager } = createAudioManagers(central, { contextFactory: () => fakeContext, maxVoices: 8, resolveCharacter: (id) => id === "rashid_1" ? character : undefined });

  await assert.rejects(() => audioLoader.acquire("missing_audio", "sfx"), (error) => error.code === "ASSET_NOT_FOUND");
  await assert.rejects(() => audioLoader.acquire("epic_tension", "sfx"), (error) => error.code === "ASSET_FORMAT_INVALID");
  await assert.rejects(() => audioLoader.acquire("broken_buffer", "sfx"), (error) => error.code === "ASSET_FORMAT_INVALID");
  const invalidMetadata = { schema_version: 1, assets: [{ id: "audio_bad", type: "sfx", path: "audio/sfx/audio_bad.xyz", name_ar: "غير مدعوم" }] };
  assert.throws(() => validateManifest(invalidMetadata), (error) => error.code === "ASSET_FORMAT_INVALID", "central manifest rejects unsupported codec extensions");

  const musicA = await musicManager.play("epic_tension", { volume: 0.6, fadeIn: 0.5, crossfade: 0.2 });
  assert.equal(musicA.playback.looping, true);
  const spatialSfx = await sfxManager.play("footstep", { volume: 0.8, pan: -0.25, spatial: { position: [3, 1, -4], refDistance: 1, maxDistance: 22 } });
  assert.ok(spatialSfx.playback.pannerNode);
  assert.equal(spatialSfx.playback.pannerNode.positionX.value, 3);
  assert.equal(spatialSfx.playback.pannerNode.maxDistance, 22);
  const concurrentSfx = await sfxManager.play("punch", { priority: 4 });
  assert.equal(audioManager.activeVoiceCount, 3, "music and multiple SFX play concurrently through separate buses");
  spatialSfx.pause(); assert.equal(spatialSfx.playback.state, "paused"); spatialSfx.resume(); assert.equal(spatialSfx.playback.state, "playing");
  spatialSfx.setVolume(0.25, 0.3); spatialSfx.setPan(0.5); spatialSfx.setPlaybackRate(1.2);
  audioManager.setBusVolume("sfx", 0.7); audioManager.setMasterVolume(0.9, 0.1);
  assert.equal(audioManager.mixer.getBusVolume("sfx"), 0.7);
  const musicB = await musicManager.play("war_drums", { volume: 0.5, crossfade: 0.4 });
  assert.equal(musicManager.activeTrack, "war_drums"); assert.equal(musicB.playback.looping, true);
  assert.equal(musicA.playback.state, "playing", "crossfade allows short intentional overlap");

  const voice = await voiceManager.play("dialogue_rashid", { characterId: "rashid_1", volume: 0.9 });
  assert.equal(voice.playback.pannerNode.follow, undefined);
  assert.ok(voice.playback.pannerNode, "voice attached to character uses a spatial panner");
  character.position.set(8, 2, 1); voice.updateSpatial();
  assert.equal(voice.playback.pannerNode.positionX.value, 8);
  await assert.rejects(() => voiceManager.play("dialogue_rashid", { characterId: "unknown_character" }), (error) => error.code === "ASSET_NOT_FOUND");
  const ambience = await ambienceManager.play("desert_wind", { volume: 0.4 });
  assert.equal(ambience.playback.looping, true);
  audioManager.setListenerTransform(new THREE.Vector3(1, 2, 3));

  const timeline = new AudioTimeline(audioManager, { resolveCharacter: (id) => id === "rashid_1" ? character : undefined });
  const clips = [{ id: "timeline-dialogue", assetId: "dialogue_rashid", bus: "voice", startTime: 2, endTime: 8, startOffset: 1, volume: 0.7, fadeIn: 0.5, fadeOut: 0.75, characterId: "rashid_1" }];
  const scheduled = await timeline.sync(clips, 0);
  assert.equal(scheduled.scheduled, 1); assert.equal(scheduled.failures.length, 0);
  const timelineHandle = timeline["clips"].get("timeline-dialogue").handle;
  assert.equal(timelineHandle.playback.state, "scheduled");
  assert.equal(timelineHandle.playback["scheduledAt"], 2);
  assert.equal(timelineHandle.playback["stopAt"], 8);
  assert.equal((await timeline.sync(clips, 0)).scheduled, 0, "repeated timeline ticks do not duplicate playback");
  fakeContext.tick(3);
  assert.equal(timelineHandle.playback.state, "playing");
  const seekResult = await timeline.seek(clips, 5);
  assert.equal(seekResult.scheduled, 1);
  const seekHandle = timeline["clips"].get("timeline-dialogue").handle;
  assert.equal(seekHandle.playback.currentTime, 4, "seek advances within the source file by elapsed timeline time");
  timeline.pause(); assert.equal(seekHandle.playback.state, "paused"); timeline.resume();
  assert.equal(seekHandle.playback.state, "playing");
  const rateUpdate = await timeline.sync(clips, 5, 2);
  assert.equal(rateUpdate.scheduled, 1, "scene speed changes reschedule the active clip");
  const rateHandle = timeline["clips"].get("timeline-dialogue").handle;
  assert.equal(rateHandle.playback["playbackRate"], 2);
  assert.equal(rateHandle.playback["offset"], 4, "speed change preserves the current source position");
  timeline.stopAll(0);
  assert.equal(timeline.activeClipCount, 0);

  musicManager.stop(0); concurrentSfx.stop(0); voice.stop(0); ambience.stop(0);
  spatialSfx.stop(0); musicB.stop(0);
  assert.equal(audioManager.activeVoiceCount, 0);
  assert.ok((releaseCounts.get("footstep") ?? 0) >= 1, "decoded asset released after last active playback stops");
  assert.equal(audioLoader.activeAssetCount, 0);
  await audioManager.dispose(); assert.equal(fakeContext.state, "closed");
  assert.equal(audioManager.activeVoiceCount, 0);
  console.log("PASS audio-system: central AssetLoader leases, missing/corrupt/wrong-type/unsupported format errors, music and overlapping SFX, independent buses/master gain, pause/resume/rate/pan/fades, crossfade, character spatial voice, distance panning, timeline schedule/seek/no-duplicates, looping ambience, cleanup and release. Test fixtures only; no production audio files registered.");
} finally { rmSync(temp, { recursive: true, force: true }); }
