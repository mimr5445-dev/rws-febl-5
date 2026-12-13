// Generates PLACEHOLDER stage backgrounds and character figures so the app and the
// Android build can run. They are simple original vector art matching the descriptions
// in src/studio/model.ts. Replace any file in public/frames with final art of the same name.
// Run: NODE_PATH=<dir containing sharp> node scripts/build-placeholder-frames.cjs
const fs = require("node:fs");
const sharp = require("sharp");

const OUT = "public/frames";
fs.mkdirSync(OUT, { recursive: true });

let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

const W = 1600, H = 900;
const vignette = `<radialGradient id="vg" cx="50%" cy="45%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.55"/></radialGradient><rect width="${W}" height="${H}" fill="url(#vg)"/>`;
const sky = (id, top, bottom) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;

const scenes = {
  dunes: `<defs>${sky("s", "#3a2a4a", "#e07a3c")}</defs><rect width="${W}" height="${H}" fill="url(#s)"/>
    <circle cx="1150" cy="470" r="90" fill="#ffd08a"/>
    <path d="M0 620 Q300 520 620 600 T1200 580 T1600 560 V900 H0Z" fill="#b5652e"/>
    <path d="M0 700 Q400 620 800 690 T1600 680 V900 H0Z" fill="#8d4a24"/>
    <path d="M0 800 Q500 760 900 820 T1600 790 V900 H0Z" fill="#5e2f18"/>
    <rect x="300" y="500" width="60" height="180" fill="#2a1a14"/><rect x="420" y="470" width="50" height="210" fill="#2a1a14"/>`,
  gate: `<defs>${sky("s", "#2b241e", "#4a3d32")}<radialGradient id="l" cx="50%" cy="60%" r="50%"><stop offset="0" stop-color="#ffcf8a"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/>
    <rect x="0" y="0" width="330" height="900" fill="#5a4a3e"/><rect x="1270" y="0" width="330" height="900" fill="#5a4a3e"/>
    <path d="M520 900 V330 Q800 60 1080 330 V900Z" fill="#17130f"/>
    <ellipse cx="800" cy="520" rx="260" ry="330" fill="url(#l)"/>
    <polygon points="700,0 900,0 1080,900 520,900" fill="#ffcf8a" opacity="0.07"/>`,
  night: (() => {
    let stars = "";
    for (let i = 0; i < 180; i++) stars += `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * 520).toFixed(0)}" r="${(0.6 + rnd() * 1.8).toFixed(1)}" fill="#fff" opacity="${(0.4 + rnd() * 0.6).toFixed(2)}"/>`;
    return `<defs>${sky("s", "#0b1433", "#2a2f6b")}</defs><rect width="${W}" height="${H}" fill="url(#s)"/>${stars}
    <circle cx="1300" cy="180" r="60" fill="#f4eedb"/><circle cx="1325" cy="165" r="54" fill="#1a2250"/>
    <path d="M0 640 Q400 560 800 630 T1600 610 V900 H0Z" fill="#151a3a"/><path d="M0 760 Q500 720 900 780 T1600 760 V900 H0Z" fill="#0c1029"/>`;
  })(),
  ruins: `<defs>${sky("s", "#d98b4a", "#f2c27a")}</defs><rect width="${W}" height="${H}" fill="url(#s)"/>
    <circle cx="800" cy="420" r="120" fill="#ffe2a8" opacity="0.7"/>
    <path d="M180 900 V380 Q230 300 280 380 V900Z" fill="#6b4a36"/><path d="M420 900 V300 L470 240 L520 300 V900Z" fill="#6b4a36"/>
    <path d="M1100 900 V420 Q1150 330 1200 420 V900Z" fill="#6b4a36"/><rect x="1280" y="520" width="200" height="380" fill="#5a3f2e"/>
    <ellipse cx="700" cy="860" rx="420" ry="60" fill="#4a3428"/><ellipse cx="1000" cy="880" rx="300" ry="50" fill="#4a3428"/>`,
  souq: `<defs>${sky("s", "#1a1210", "#2c211a")}<radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffb347" stop-opacity="0.55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/>
    ${[0, 1, 2, 3, 4].map((i) => `<path d="M${120 + i * 300} 640 V360 Q${180 + i * 300} 250 ${240 + i * 300} 360 V640Z" fill="#3a2a20"/>`).join("")}
    ${[0, 1, 2, 3].map((i) => `<circle cx="${240 + i * 300}" cy="420" r="60" fill="url(#g)"/><circle cx="${240 + i * 300}" cy="430" r="14" fill="#ffb347"/>`).join("")}
    <rect y="640" width="${W}" height="260" fill="#4a3a2c"/><ellipse cx="800" cy="760" rx="500" ry="40" fill="#8a6a44" opacity="0.5"/>`,
  oasis: `<defs>${sky("s", "#ff9f5a", "#ffd48a")}<linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f6b6e"/><stop offset="1" stop-color="#1d3538"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="800" cy="420" r="110" fill="#ffe9b8"/>
    <rect y="560" width="${W}" height="340" fill="url(#w)"/>
    <path d="M300 600 Q320 420 360 300" stroke="#2a1f14" stroke-width="22" fill="none"/>
    <ellipse cx="360" cy="290" rx="150" ry="50" fill="#2f4a2a" transform="rotate(-10 360 290)"/><ellipse cx="260" cy="300" rx="110" ry="36" fill="#2f4a2a" transform="rotate(-30 260 300)"/>
    <path d="M1240 620 Q1260 430 1300 320" stroke="#2a1f14" stroke-width="20" fill="none"/>
    <ellipse cx="1300" cy="310" rx="140" ry="46" fill="#2f4a2a" transform="rotate(12 1300 310)"/>`,
  roof: `<defs>${sky("s", "#2a2440", "#d9775a")}</defs><rect width="${W}" height="${H}" fill="url(#s)"/>
    <circle cx="1080" cy="560" r="70" fill="#ffd9a0" opacity="0.8"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const x = i * 220 - 40; const h = 160 + ((i * 97) % 140); return `<rect x="${x}" y="${740 - h}" width="200" height="${h + 160}" fill="#1d1a2e"/>` + (i % 3 === 0 ? `<ellipse cx="${x + 100}" cy="${740 - h}" rx="90" ry="50" fill="#1d1a2e"/>` : "") + `<rect x="${x + 40}" y="${760 - h}" width="22" height="30" fill="#ffd27a"/><rect x="${x + 120}" y="${800 - h}" width="22" height="30" fill="#ffd27a" opacity="0.7"/>`; }).join("")}
    <rect y="740" width="${W}" height="160" fill="#16132a"/>`,
};

const svgDoc = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${inner}${vignette}</svg>`;

const figures = {
  traveler: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="1200" viewBox="0 0 420 1200">
    <path d="M120 300 Q210 250 300 300 L350 1160 H70Z" fill="#2a2622"/>
    <path d="M150 330 L210 1160 M270 330 L230 1160" stroke="#3a342e" stroke-width="5" fill="none"/>
    <rect x="98" y="790" width="224" height="36" fill="#d09a4e"/>
    <path d="M160 300 Q210 330 260 300 L268 360 Q210 380 152 360Z" fill="#b87333"/>
    <path d="M130 250 Q210 110 290 250 L300 330 Q210 290 120 330Z" fill="#1f1c1a"/>
    <ellipse cx="210" cy="250" rx="62" ry="78" fill="#c18f63"/>
    <path d="M150 230 Q210 200 270 230 L268 245 Q210 225 152 245Z" fill="#1f1c1a"/></svg>`,
  merchant: `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="1200" viewBox="0 0 420 1200">
    <path d="M140 300 H280 L320 1160 H100Z" fill="#6f7780"/>
    <path d="M210 300 V1160" stroke="#5c646c" stroke-width="5"/>
    <rect x="130" y="700" width="160" height="30" fill="#8a5c25"/>
    <ellipse cx="210" cy="230" rx="62" ry="72" fill="#c18f63"/>
    <ellipse cx="210" cy="170" rx="95" ry="48" fill="#e8e2d4"/>
    <rect x="130" y="180" width="160" height="26" fill="#e8e2d4"/></svg>`,
};

(async () => {
  for (const [id, inner] of Object.entries(scenes)) {
    const full = svgDoc(W, H, inner);
    await sharp(Buffer.from(full)).webp({ quality: 86 }).toFile(`${OUT}/${id}.webp`);
    await sharp(Buffer.from(full)).resize(960, 540).webp({ quality: 84 }).toFile(`${OUT}/${id}-poster.webp`);
    await sharp(Buffer.from(full)).resize(320, 180).webp({ quality: 80 }).toFile(`${OUT}/${id}-thumb.webp`);
  }
  for (const [id, svg] of Object.entries(figures)) {
    await sharp(Buffer.from(svg)).webp({ quality: 92 }).toFile(`${OUT}/${id}.webp`);
  }
  console.log("placeholder frames written to", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
