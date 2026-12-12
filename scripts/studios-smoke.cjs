// End-to-end check of the seven studios. Run against a started preview:
//   node scripts/studios-smoke.cjs            (covers are written to public/hub when CAPTURE=1)
const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const base = process.env.TEST_URL || "http://127.0.0.1:3000";
const capture = process.env.CAPTURE === "1";
const shot = { battle: 9.4, action: 6.3, story: 4.2, strategy: 6.6, explainer: 6.2, history: 5.0, free: 3.4 };

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const errors = [];

  for (const id of Object.keys(shot)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => errors.push(`${id}: ${e.message}`));
    await page.goto(`${base}${id === "free" ? "/motion" : "/studios/" + id}`, { waitUntil: "networkidle" });
    await page.locator("canvas").waitFor({ state: "visible", timeout: 20000 });
    await page.waitForTimeout(900);
    const before = await page.locator("canvas").evaluate((c) => c.toDataURL("image/jpeg", 0.5));
    await page.locator(".ms-range").evaluate((el, v) => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      set.call(el, String(v));
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, shot[id]);
    await page.waitForTimeout(2600);
    const data = await page.locator("canvas").evaluate((c) => c.toDataURL("image/jpeg", 0.92));
    assert.notEqual(before, data, `${id}: frame must change after seeking`);
    if (capture) {
      const sharp = require("sharp");
      await sharp(Buffer.from(data.split(",")[1], "base64"))
        .resize(960, 540, { fit: "cover", position: "centre" })
        .jpeg({ quality: 84 })
        .toFile(`public/hub/${id}.jpg`);
    }
    console.log(`PASS ${id}: renders and animates at ${await page.locator(".ms-time-readout strong").innerText()}`);
    await page.close();
  }

  // Authoring walk-through on a phone-sized story studio
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(`phone: ${e.message}`));
  await page.goto(`${base}/studios/story`, { waitUntil: "networkidle" });
  await page.locator("canvas").waitFor({ state: "visible" });
  await page.waitForTimeout(800);
  const nav = (name) => page.locator(".ms-nav").getByRole("button", { name, exact: true });

  await nav("المكتبة").click();
  const counts = {};
  for (const [tab, n] of [["الشخصيات", 28], ["الآليات", 12], ["البيئات", 12], ["الأجسام", 14], ["الحركات", 32], ["الكاميرات", 22], ["الصوت", 14]]) {
    await page.locator(".ms-subtabs").getByRole("button", { name: new RegExp("^" + tab) }).click();
    counts[tab] = await page.locator(".ms-card").count();
    assert.equal(counts[tab], n, `${tab} count`);
  }
  console.log("PASS library sizes", JSON.stringify(counts));

  await page.locator(".ms-subtabs").getByRole("button", { name: /^الشخصيات/ }).click();
  await page.locator(".ms-search input").fill("هدى");
  assert.equal(await page.locator(".ms-card").count(), 1, "search narrows to one character");
  await page.locator(".ms-card").getByRole("button", { name: "أضف للمسرح" }).click();
  await page.locator(".ms-action-dock").waitFor({ state: "visible" });
  await page.locator(".ms-dock-tabs").getByRole("button", { name: "حياة", exact: true }).click();
  await page.locator(".ms-action-dock").getByRole("button", { name: "جلوس", exact: true }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: ".rakan-qa/v5-phone-dock.png" });

  await nav("المشهد").click();
  await page.locator(".ms-seg").getByRole("button", { name: "ثلج", exact: true }).click();
  await page.locator(".ms-seg").getByRole("button", { name: "ليل", exact: true }).click();
  await page.locator(".ms-btn-row").getByRole("button", { name: "حريق", exact: true }).click();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: ".rakan-qa/v5-phone-snow.png" });

  await nav("السيناريو").click();
  const json = JSON.parse(await page.locator(".ms-code").inputValue());
  assert.equal(json.weather, "snow");
  assert.equal(json.timeOfDay, "night");
  assert.ok(json.cast.some((c) => c.asset === "doctor"), "doctor joined the cast");
  assert.ok(json.events.some((e) => e.type === "action" && e.anim === "sit"), "sit recorded");
  assert.ok(json.events.some((e) => e.type === "vfx" && e.effect === "fire"), "fire effect recorded");
  await page.locator(".ms-code").fill('{"format":"rakan.motion","version":4,"title":"x","environment":"moon","duration":9,"cast":[],"events":[]}');
  await page.getByRole("button", { name: "شغّل السيناريو" }).click();
  await page.locator(".ms-error").waitFor({ state: "visible" });
  console.log("PASS authoring: add character, sit, snow, night, fire; bad script rejected");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, "no horizontal overflow");
  await page.close();

  // Every library asset must construct and animate without a runtime error.
  const lab = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  lab.on("pageerror", (e) => errors.push(`library: ${e.message}`));
  await lab.goto(`${base}/motion`, { waitUntil: "networkidle" });
  await lab.locator("canvas").waitFor({ state: "visible" });
  const labNav = (name) => lab.locator(".ms-nav").getByRole("button", { name, exact: true });
  const minimal = (env) =>
    JSON.stringify({ format: "rakan.motion", version: 4, title: "فحص المكتبة", environment: env, duration: 20, music: { track: "silence", volume: 0, fadeIn: 0, fadeOut: 0 }, cast: [{ id: "zaid_1", asset: "zaid", x: 0, z: 0 }], events: [] });
  const reset = async (env) => {
    await labNav("السيناريو").click();
    await lab.locator(".ms-code").fill(minimal(env));
    await lab.getByRole("button", { name: "شغّل السيناريو" }).click();
    await lab.waitForTimeout(300);
  };
  const addAll = async (tab, from, to) => {
    for (let i = from; i < to; i++) {
      await labNav("المكتبة").click();
      await lab.locator(".ms-subtabs").getByRole("button", { name: new RegExp("^" + tab) }).click();
      await lab.locator(".ms-card").nth(i).locator(".ms-btn-primary").click();
    }
    await lab.waitForTimeout(900);
  };
  await reset("desert_front");
  await addAll("الآليات", 0, 12);
  await reset("green_village");
  await addAll("الأجسام", 0, 14);
  await lab.screenshot({ path: ".rakan-qa/v5-all-props.png" });
  await reset("studio_stage");
  await addAll("الشخصيات", 0, 14);
  await lab.screenshot({ path: ".rakan-qa/v5-cast-a.png" });
  await reset("tech_lab");
  await addAll("الشخصيات", 14, 28);
  console.log("PASS all 12 vehicles, 14 props and 28 characters construct");

  let clips = 0;
  for (const tab of ["تنقّل", "قتال", "تعبير", "حياة", "مشاعر"]) {
    await lab.locator(".ms-dock-tabs").getByRole("button", { name: tab, exact: true }).click();
    const chips = lab.locator(".ms-action-dock .ms-chip-row .ms-chip");
    for (let i = 0, n = await chips.count(); i < n; i++) {
      await chips.nth(i).click();
      await lab.waitForTimeout(140);
      clips++;
    }
  }
  await lab.waitForTimeout(2200);
  const cams = lab.locator(".ms-cam-strip .ms-cam-chip");
  for (let i = 0, n = await cams.count(); i < n; i++) await cams.nth(i).click();
  console.log(`PASS ${clips} dock actions and ${await cams.count()} camera modes run`);

  for (let i = 0; i < 12; i++) {
    await labNav("المكتبة").click();
    await lab.locator(".ms-subtabs").getByRole("button", { name: /^البيئات/ }).click();
    await lab.locator(".ms-card").nth(i).locator(".ms-btn-primary").click();
    await lab.waitForTimeout(350);
  }
  await reset("mountain_pass");
  await labNav("المشهد").click();
  for (const name of ["فجر", "نهار", "غروب", "ليل", "صافٍ", "مطر", "غبار", "ثلج", "ضباب"]) {
    await lab.locator(".ms-seg").getByRole("button", { name, exact: true }).click();
    await lab.waitForTimeout(250);
  }
  for (const name of ["انفجار", "تهشّم زجاج", "تحطّم صناديق", "ستار دخاني", "حريق", "شعلة مضيئة", "شرر"]) {
    if (!(await lab.locator(".ms-drawer").count())) await labNav("المشهد").click();
    await lab.locator(".ms-btn-row").getByRole("button", { name, exact: true }).click();
    await lab.waitForTimeout(300);
  }
  await lab.waitForTimeout(1500);
  console.log("PASS 12 environments, 4 times, 5 weathers and 7 effects run");
  await lab.close();

  const hub = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  hub.on("pageerror", (e) => errors.push(`hub: ${e.message}`));
  await hub.goto(base + "/", { waitUntil: "networkidle" });
  assert.equal(await hub.locator(".hub-card").count(), 7);
  assert.equal(await hub.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await hub.screenshot({ path: ".rakan-qa/v5-hub-phone.png" });
  await hub.close();

  await browser.close();
  assert.deepEqual(errors, []);
  console.log("PASS hub lists 7 studios, zero runtime errors");
})().catch((e) => {
  console.error("FAIL", e.message);
  process.exit(1);
});
