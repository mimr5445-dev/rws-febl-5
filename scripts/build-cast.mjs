// Builds three illustrated cast members (transparent WebP) that share the studio's cinematic grade.
import sharp from "sharp";
const W = 420;
const H = 1200;
const defs = `<defs>
<linearGradient id="rim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb977" stop-opacity=".12"/><stop offset="1" stop-color="#0b0a08" stop-opacity="0"/></linearGradient>
<linearGradient id="dark" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#3a3f45"/><stop offset=".55" stop-color="#242830"/><stop offset="1" stop-color="#14171b"/></linearGradient>
<linearGradient id="skin" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#e0b284"/><stop offset=".7" stop-color="#c18f63"/><stop offset="1" stop-color="#8a6042"/></linearGradient>
<linearGradient id="cloth" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#7f8b93"/><stop offset=".5" stop-color="#57616b"/><stop offset="1" stop-color="#333a43"/></linearGradient>
<linearGradient id="teal" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#3f7f83"/><stop offset=".55" stop-color="#26585f"/><stop offset="1" stop-color="#16363c"/></linearGradient>
<linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd493"/><stop offset=".6" stop-color="#d09a4e"/><stop offset="1" stop-color="#8a5c25"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd79b" stop-opacity=".85"/><stop offset="1" stop-color="#ffb45e" stop-opacity="0"/></radialGradient>
</defs>`;
const legs = (c1, c2) => `
<path d="M172 720 L158 1090 Q156 1112 178 1114 L208 1114 Q224 1112 222 1092 L214 730 Z" fill="${c1}"/>
<path d="M236 726 L248 1092 Q250 1112 272 1114 L300 1114 Q316 1112 312 1090 L288 724 Z" fill="${c2}"/>
<path d="M148 1100 Q142 1136 178 1140 L222 1140 Q238 1138 236 1116 L212 1114 L152 1116 Z" fill="#191512"/>
<path d="M266 1116 L244 1114 L246 1138 Q250 1146 286 1144 L314 1140 Q324 1136 314 1106 Z" fill="#191512"/>`;
const frame = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${inner}</svg>`;
const nour = frame(`${legs("#1b2026", "#151a20")}
<path d="M148 322 Q132 560 168 764 L320 764 Q344 540 302 318 Q256 260 206 262 Q158 268 148 322 Z" fill="url(#teal)"/>
<path d="M302 318 Q344 540 320 764 L284 760 Q306 520 280 326 Z" fill="#0e2a30" opacity=".9"/>
<path d="M148 322 Q132 560 162 768 L200 764 Q178 540 184 330 Z" fill="url(#rim)" opacity=".6"/>
<path d="M174 268 Q208 246 244 262 L252 302 Q206 282 168 302 Z" fill="#101b20"/>
<path d="M188 188 Q188 136 214 132 Q244 128 248 174 L250 214 Q248 258 216 262 Q190 260 186 220 Z" fill="url(#skin)"/>
<path d="M170 140 Q186 120 218 122 Q252 124 262 152 Q252 178 246 214 Q244 172 230 156 Q210 138 184 156 Q172 166 170 190 Z" fill="#1d1611"/>
<path d="M240 150 Q268 176 266 214 Q282 246 272 282 Q262 314 248 330 Q266 268 252 226 Q244 190 228 168 Z" fill="#241a14" opacity=".92"/>
<path d="M198 198 Q210 192 222 199" stroke="#3b2a1f" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M240 200 Q250 196 258 202" stroke="#3b2a1f" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/>
<path d="M210 230 Q218 234 227 230" stroke="#8b5a46" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M196 214 Q204 209 212 213" stroke="#7a4a38" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>
<path d="M228 214 Q237 209 246 214" stroke="#7a4a38" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>
<path d="M148 332 Q118 480 136 652 Q142 676 164 668 Q178 650 174 620 Q164 480 184 344 Z" fill="url(#teal)"/>
<path d="M304 332 Q334 478 318 648 Q314 672 294 664 Q280 648 284 618 Q294 480 276 344 Z" fill="#194349"/>
<path d="M136 662 Q120 704 130 720 Q148 730 160 712 Q166 692 160 666 Z" fill="url(#skin)"/>
<path d="M316 656 Q332 694 324 714 Q304 726 294 706 Q288 686 294 652 Z" fill="url(#skin)"/>
<path d="M138 342 Q236 382 304 350 L314 386 Q232 420 134 376 Z" fill="#2b2016" opacity=".94"/>
<path d="M298 376 Q332 490 314 586 L288 578 Q302 480 284 382 Z" fill="#5d4128"/>
<rect x="262" y="486" width="60" height="78" rx="8" fill="#7d5130"/>
<rect x="270" y="500" width="44" height="50" rx="4" fill="#cdb78f"/>
<path d="M276 512 h32 M276 524 h26 M276 536 h30" stroke="#8d7652" stroke-width="3" stroke-linecap="round"/>
<circle cx="208" cy="286" r="7" fill="#c9a978"/>
<ellipse cx="210" cy="1160" rx="118" ry="14" fill="#000" opacity=".2"/>`);
const hassan = frame(`${legs("#2a241d", "#221d17")}
<path d="M144 320 Q128 560 168 756 L322 756 Q346 540 306 318 Q260 262 208 264 Q158 270 144 320 Z" fill="url(#cloth)"/>
<path d="M306 318 Q346 540 322 756 L288 752 Q308 520 288 326 Z" fill="#2c3239" opacity=".9"/>
<path d="M144 320 Q130 560 160 764 L198 760 Q176 540 182 328 Z" fill="url(#rim)" opacity=".55"/>
<path d="M176 268 Q210 246 244 262 L250 300 Q206 282 170 300 Z" fill="#3b3128"/>
<path d="M190 196 Q190 142 216 138 Q244 134 248 178 L250 216 Q248 258 218 262 Q192 260 188 224 Z" fill="url(#skin)"/>
<path d="M186 244 Q210 268 244 240 Q252 274 240 298 Q214 318 190 296 Q178 274 186 244 Z" fill="#e4dcd0"/>
<path d="M196 248 Q214 262 236 244 L238 268 Q214 288 194 266 Z" fill="#cfc4b5" opacity=".8"/>
<path d="M198 198 Q210 192 222 198" stroke="#4a3628" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M236 200 Q246 196 254 202" stroke="#4a3628" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M186 158 Q214 128 254 146 Q272 156 270 176 Q262 190 246 178 Q220 162 190 178 Z" fill="#ded0b4"/>
<path d="M150 330 Q120 478 138 646 Q144 668 164 660 Q176 642 172 614 Q164 480 184 340 Z" fill="url(#cloth)"/>
<path d="M300 330 Q330 470 316 634 Q312 656 294 650 Q282 636 286 608 Q294 476 276 340 Z" fill="#3c444d"/>
<path d="M138 650 Q124 690 134 706 Q152 714 160 698 Q166 678 160 656 Z" fill="url(#skin)"/>
<path d="M314 642 Q332 676 326 700 Q308 712 298 694 Q290 674 294 648 Z" fill="url(#skin)"/>
<circle cx="330" cy="720" r="70" fill="url(#glow)" opacity=".55"/>
<path d="M310 690 L344 690 L352 760 L300 760 Z" fill="url(#brass)"/>
<rect x="300" y="678" width="54" height="14" rx="4" fill="#6b4a22"/>
<path d="M320 690 Q326 666 334 690" stroke="#6b4a22" stroke-width="5" fill="none"/>
<ellipse cx="210" cy="1160" rx="120" ry="14" fill="#000" opacity=".24"/>`);
const guard = frame(`${legs("#2d2a24", "#25221d")}
<path d="M148 320 Q132 540 162 744 L318 744 Q340 520 300 316 Q258 262 206 264 Q160 270 148 320 Z" fill="url(#dark)"/>
<path d="M300 316 Q340 520 318 744 L288 740 Q306 500 282 322 Z" fill="#0f1216" opacity=".92"/>
<path d="M148 320 Q134 540 158 748 L194 744 Q176 520 184 326 Z" fill="url(#rim)" opacity=".45"/>
<path d="M174 268 Q208 244 244 260 L252 302 Q206 280 168 300 Z" fill="#1b2027"/>
<path d="M188 194 Q188 140 214 136 Q244 132 248 178 L250 216 Q248 258 216 262 Q190 260 186 222 Z" fill="url(#skin)"/>
<path d="M194 246 Q212 262 234 244 L236 274 Q214 292 192 272 Z" fill="#332a22"/>
<path d="M182 176 Q186 132 216 128 Q250 126 254 172 L246 172 Q242 146 214 146 Q192 148 188 178 Z" fill="#161b21"/>
<path d="M176 168 Q206 146 258 166 L260 184 Q208 172 176 186 Z" fill="#20272f"/>
<path d="M198 198 Q210 194 222 200" stroke="#3c2c22" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M150 330 Q122 470 140 636 Q146 660 166 652 Q178 634 174 606 Q164 478 184 338 Z" fill="url(#dark)"/>
<path d="M302 330 Q330 470 316 632 Q312 654 294 648 Q282 634 286 606 Q294 474 278 340 Z" fill="#181d24"/>
<path d="M138 640 Q124 680 134 696 Q152 704 160 688 Q166 668 160 646 Z" fill="url(#skin)"/>
<path d="M314 632 Q332 668 324 690 Q306 702 298 684 Q290 664 294 640 Z" fill="url(#skin)"/>
<path d="M300 300 Q316 372 306 452 L332 452 Q342 366 322 296 Z" fill="#2f2820"/>
<path d="M286 430 Q330 414 350 444 L328 470 Q304 454 278 464 Z" fill="#4a3a28"/>
<ellipse cx="210" cy="1160" rx="118" ry="14" fill="#000" opacity=".25"/>`);
for (const [id, svg] of Object.entries({ nour, hassan, guard })) {
  const buffer = await sharp(Buffer.from(svg))
    .resize({ height: 1200 })
    .webp({ quality: 92 })
    .toBuffer();
  await sharp(buffer).toFile(`public/frames/${id}.webp`);
  const meta = await sharp(buffer).metadata();
  console.log(
    id,
    meta.width,
    meta.height,
    meta.hasAlpha ? "alpha" : "no-alpha",
  );
}
