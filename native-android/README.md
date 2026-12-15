# Rakan Native — Android custom engine prototype

This is a new Android application and native C++ rendering engine. It does not embed the legacy film app or the web/Three.js engine.

## Current slice

- Native C++ renderer using OpenGL ES 3.0 through the Android NDK.
- glTF 2.0 / GLB mesh, material-factor, skin, and linear skeletal-animation loading using vendored `cgltf` (MIT).
- Touch orbit, play/pause for the model's first animation, file picker import, and a bundled ambience WAV.
- Bundles the existing `prisma_human` GLTF and wind recording as sample inputs.

The renderer evaluates one linear animation clip at a time and supports skeletons up to 48 joints. It does not yet load texture maps or implement timeline scenes, physics, or MP4 export. Cubic-spline animation, morph targets, and `.gltf` files that refer to external buffers are not supported yet; the sample GLTF embeds its data.

## Build

GitHub Actions workflow `Rakan Native Android` builds a debug APK and publishes it as a workflow artifact. The existing Android film workflow remains separate.
