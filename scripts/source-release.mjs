import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
// Explicit allowlist: NO environment, keystore, DB, cache or test browser profile.
const dest = fs.mkdtempSync(path.join(os.tmpdir(), "rakan-src-"));
const files = [
  "src",
  "android",
  ".github/workflows",
  "content",
  "docs",
  "scripts",
  "public/frames",
  "public/images",
  "public/sound",
  "public/icon.svg",
  "public/icon-192.png",
  "public/icon-512.png",
  "public/director-v2.md",
  "public/releases/RakanWS-2.0.0-preview.apk",
  "public/releases/RakanWS-2.0.0-preview.apk.sha256",
  "public/releases/RakanWS-director-2.0.zip",
  "AGENTS.md",
  "README.md",
  "CHANGELOG.md",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "drizzle.config.json",
  "next.config.ts",
  "postcss.config.mjs",
  "eslint.config.mjs",
  ".gitignore",
];
const out = path.resolve("public/releases/RakanWS-3.0.0-source.zip");
try {
  for (const name of files) {
    if (!fs.existsSync(name)) continue;
    const p = path.join(dest, "RakanWS", name);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.cpSync(name, p, {
      recursive: true,
      filter: (src) =>
        !src.endsWith(".p12") &&
        !src.endsWith(".jks") &&
        !src.endsWith(".keystore") &&
        !src.endsWith(".idsig") &&
        !src.includes("contact-sheet") &&
        !src.endsWith("-source.png"),
    });
  }
  fs.rmSync(out, { force: true });
  execFileSync("zip", ["-qr", out, "RakanWS"], { cwd: dest });
  console.log(
    "Downloadable source bundle:",
    (fs.statSync(out).size / 1048576).toFixed(1),
    "MiB",
  );
} finally {
  fs.rmSync(dest, { recursive: true, force: true });
}
