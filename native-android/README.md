# Rakan Native — Android custom engine prototype

This is a new Android application and native C++ rendering engine. It does not embed the legacy film app or the web/Three.js engine.

## Current slice

- Native C++ renderer using OpenGL ES 3.0 through the Android NDK.
- glTF 2.0 / GLB mesh, base-color PNG/JPEG textures, metallic/roughness and normal maps, alpha `OPAQUE`/`MASK`/`BLEND`, material factors, skin, and linear skeletal-animation loading using vendored `cgltf` (MIT). The latest map and alpha changes passed the asset check and APK build in GitHub Actions run `49678358860`; visual checks on an actual phone remain outstanding.
- Touch orbit, play/pause for the model's first animation, import from GLB / self-contained glTF / a ZIP model package, and browse/import local audio files.
- Ready-made model list: the rigged Prisma human, the textured animated Cozmo robot, and a textured Earth mesh. The Cozmo and Earth samples came from the project owner's supplied archive.
- The last successfully loaded model is reopened on the next app launch; a missing or unreadable stored model falls back to Prisma.
- Drag with one finger to orbit; pinch with two fingers to zoom; use **إعادة ضبط الكاميرا** to restore the initial view.
- Bundles the existing `prisma_human` GLTF and wind recording as sample inputs.

The renderer evaluates one linear animation clip at a time and supports skeletons up to 48 joints. A ZIP package may contain one or more `.gltf` / `.glb` models plus their external buffers and images; when it has multiple models, the app asks which one to load. Extraction rejects paths outside the package folder and caps expanded data at 200 MiB and 1,000 entries. The native reader receives the package root and blocks external paths outside it. A standalone `.gltf` must embed its buffers. Textures currently use UV set 0 and PNG/JPEG decoding through Android BitmapFactory. Rendering uses a compact single-light PBR approximation. Texture transforms, exact per-object transparent sorting, cubic-spline animation, morph targets, timeline scenes, physics, and MP4 export remain unimplemented. A new import clears the prior imported package from private storage.

The audio panel lists bundled demo clips and imported files. Import accepts WAV, MP3, M4A, OGG, AAC, and FLAC, subject to Android's decoder support; it stores up to 20 files / 250 MiB total (100 MiB per file) in app-private storage. Bundled audio is demo material, not field recording.

## Build

GitHub Actions workflow `Rakan Native Android` builds a debug APK and publishes it as a workflow artifact. The existing Android film workflow remains separate.

Phone-first installation and asset-import instructions are in [`docs/NATIVE-ANDROID.md`](../docs/NATIVE-ANDROID.md).
