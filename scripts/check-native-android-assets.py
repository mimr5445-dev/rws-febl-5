#!/usr/bin/env python3
"""Validate the glTF sample files consumed by the native Android renderer."""

from __future__ import annotations

import base64
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = [
    ROOT / "public/assets/characters/prisma_human/model.gltf",
    ROOT / "native-android/app/src/main/assets/samples/cozmo/model.gltf",
    ROOT / "native-android/app/src/main/assets/samples/earth/model.gltf",
]
MAX_JOINTS = 48
COMPONENT_BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
TYPE_COMPONENTS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}


def fail(path: Path, message: str) -> None:
    raise ValueError(f"{path.relative_to(ROOT)}: {message}")


def data_uri(uri: str, path: Path, label: str) -> bytes:
    if not uri.startswith("data:") or "," not in uri:
        fail(path, f"{label} is not embedded as a data URI")
    metadata, payload = uri.split(",", 1)
    try:
        if ";base64" in metadata:
            return base64.b64decode(payload, validate=True)
        from urllib.parse import unquote_to_bytes

        return unquote_to_bytes(payload)
    except Exception as error:  # bad encoding should identify the source file
        fail(path, f"invalid {label} data URI ({error})")


def validate(path: Path) -> dict[str, int | str]:
    try:
        document = json.loads(path.read_text(encoding="utf-8"))
    except Exception as error:
        fail(path, f"invalid JSON ({error})")
    if document.get("asset", {}).get("version") != "2.0":
        fail(path, "expected glTF 2.0")

    buffers: list[bytes] = []
    for index, buffer in enumerate(document.get("buffers", [])):
        uri = buffer.get("uri")
        if not uri:
            fail(path, f"buffer {index} has no embedded URI")
        raw = data_uri(uri, path, f"buffer {index}")
        if len(raw) != buffer.get("byteLength"):
            fail(path, f"buffer {index} byteLength does not match decoded data")
        buffers.append(raw)

    views = document.get("bufferViews", [])
    for index, view in enumerate(views):
        buffer_index = view.get("buffer", 0)
        if buffer_index >= len(buffers):
            fail(path, f"bufferView {index} refers to missing buffer {buffer_index}")
        start = view.get("byteOffset", 0)
        end = start + view.get("byteLength", 0)
        if start < 0 or end > len(buffers[buffer_index]):
            fail(path, f"bufferView {index} exceeds its buffer")

    for index, accessor in enumerate(document.get("accessors", [])):
        if "bufferView" not in accessor:
            if "sparse" in accessor:
                continue
            fail(path, f"accessor {index} has no bufferView")
        view_index = accessor["bufferView"]
        if view_index >= len(views):
            fail(path, f"accessor {index} refers to missing bufferView {view_index}")
        component_size = COMPONENT_BYTES.get(accessor.get("componentType"))
        component_count = TYPE_COMPONENTS.get(accessor.get("type"))
        count = accessor.get("count", 0)
        if not component_size or not component_count or count < 0:
            fail(path, f"accessor {index} has unsupported type or componentType")
        element_size = component_size * component_count
        stride = views[view_index].get("byteStride", element_size)
        needed = accessor.get("byteOffset", 0) + (count - 1) * stride + element_size if count else 0
        if needed > views[view_index].get("byteLength", 0):
            fail(path, f"accessor {index} exceeds its bufferView")

    image_count = 0
    for index, image in enumerate(document.get("images", [])):
        if "uri" in image:
            raw = data_uri(image["uri"], path, f"image {index}")
        elif "bufferView" in image:
            view_index = image["bufferView"]
            if view_index >= len(views):
                fail(path, f"image {index} refers to missing bufferView {view_index}")
            view = views[view_index]
            raw = buffers[view.get("buffer", 0)][view.get("byteOffset", 0):view.get("byteOffset", 0) + view["byteLength"]]
        else:
            fail(path, f"image {index} has no embedded source")
        if not (raw.startswith(b"\x89PNG\r\n\x1a\n") or raw.startswith(b"\xff\xd8\xff")):
            fail(path, f"image {index} is not PNG or JPEG")
        image_count += 1

    node_count = len(document.get("nodes", []))
    skin_counts = [len(skin.get("joints", [])) for skin in document.get("skins", [])]
    if any(count > MAX_JOINTS for count in skin_counts):
        fail(path, f"skin exceeds the renderer's {MAX_JOINTS}-joint limit")
    animation_channels = 0
    for animation in document.get("animations", []):
        for sampler in animation.get("samplers", []):
            if sampler.get("interpolation", "LINEAR") == "CUBICSPLINE":
                fail(path, "CUBICSPLINE animation is not supported by this engine build")
        animation_channels += len(animation.get("channels", []))
    mesh_count = len(document.get("meshes", []))
    if not mesh_count:
        fail(path, "no mesh is available to render")
    return {
        "nodes": node_count,
        "meshes": mesh_count,
        "images": image_count,
        "skins": len(skin_counts),
        "max_joints": max(skin_counts, default=0),
        "animations": len(document.get("animations", [])),
        "channels": animation_channels,
    }


def main() -> int:
    try:
        for path in SAMPLES:
            result = validate(path)
            detail = ", ".join(f"{key}={value}" for key, value in result.items())
            print(f"PASS {path.relative_to(ROOT)} ({detail})")
    except ValueError as error:
        print(f"FAIL {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
