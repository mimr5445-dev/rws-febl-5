# Rakan Native — Android custom engine prototype

This is a new Android application and native C++ rendering engine. It does not embed the legacy film app or the web/Three.js engine.

## Current slice

- Native C++ renderer using OpenGL ES 3.0 through the Android NDK.
- glTF 2.0 / GLB mesh and material-factor loading using vendored `cgltf` (MIT).
- Touch orbit, file picker import, and a real bundled ambience WAV.
- Bundles the existing `prisma_human` GLTF and wind recording as sample inputs.

The current renderer displays static mesh geometry and base-color factors. It does not yet evaluate skeletal animation, texture maps, timeline scenes, physics, or MP4 export. Separate `.gltf` files that refer to external buffers need those sibling files to be selected/imported as a package; the sample GLTF embeds its data.

## Build

GitHub Actions workflow `Rakan Native Android` builds a debug APK and publishes it as a workflow artifact. The existing Android film workflow remains separate.
