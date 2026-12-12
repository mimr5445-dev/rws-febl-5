import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import ts from "typescript";
const src = ts.transpileModule(fs.readFileSync("src/studio/model.ts", "utf8"), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
  },
}).outputText;
const { INITIAL, directorGuide, STAGES, CAMERAS, SOUNDS, validateFilm } =
  await import(
    "data:text/javascript;base64," + Buffer.from(src).toString("base64")
  );
if (!validateFilm(JSON.stringify(INITIAL)).ok)
  throw Error("Reference film did not validate");
fs.mkdirSync("public/releases", { recursive: true });
fs.writeFileSync("android/demo.json", JSON.stringify(INITIAL, null, 2));
fs.writeFileSync("public/director-v2.md", directorGuide());
const target = fs.mkdtempSync(path.join(os.tmpdir(), "rakan-director-"));
try {
  fs.mkdirSync(path.join(target, "frames"));
  fs.mkdirSync(path.join(target, "sound"));
  for (const s of Object.keys(STAGES)) {
    for (const suffix of [".webp", "-poster.webp", "-thumb.webp"])
      fs.copyFileSync(
        "public/frames/" + s + suffix,
        path.join(target, "frames", s + suffix),
      );
  }
  fs.copyFileSync(
    "public/frames/traveler.webp",
    path.join(target, "frames/traveler.webp"),
  );
  for (const n of ["wind", "score"])
    fs.copyFileSync(
      "public/sound/" + n + ".wav",
      path.join(target, "sound", n + ".wav"),
    );
  fs.writeFileSync(path.join(target, "DIRECTOR.md"), directorGuide());
  fs.writeFileSync(
    path.join(target, "example.rakan.json"),
    JSON.stringify(INITIAL, null, 2),
  );
  fs.writeFileSync(
    path.join(target, "catalog.json"),
    JSON.stringify(
      {
        version: 2,
        stages: STAGES,
        actors: {
          traveler: {
            name: "المسافر",
            image: "frames/traveler.webp",
            description: "مسافر برداء فحمي ووشاح نحاسي، منظور خلفي ثابت.",
          },
        },
        cameras: CAMERAS,
        sounds: Object.fromEntries(
          Object.entries(SOUNDS).map(([id, name]) => [
            id,
            {
              name,
              file: id === "silence" ? null : "sound/" + id + ".wav",
              sampleRate: 22050,
              description:
                id === "wind"
                  ? "هسيس هوائي منخفض، بلا حوار."
                  : id === "score"
                    ? "موسيقى أصلية هادئة بنغمات وترية مصطنعة."
                    : "صمت مقصود.",
            },
          ]),
        ),
      },
      null,
      2,
    ),
  );
  execFileSync(
    "zip",
    ["-qr", path.resolve("public/releases/RakanWS-director-3.0.zip"), "."],
    { cwd: target },
  );
} finally {
  fs.rmSync(target, { recursive: true, force: true });
}
console.log(
  "Synced native demo, director guide, asset mirror, example and catalog.",
);
