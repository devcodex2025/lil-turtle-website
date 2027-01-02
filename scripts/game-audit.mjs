import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const label = process.argv[2];
assert.match(label ?? "", /^[a-z0-9-]+$/);
const art = label === "art";
const dir = art ? "tmp/art" : "docs/quality/" + label;
await mkdir(dir, { recursive: true });

function summary(values) {
  const sorted = values.toSorted((a,b) => a-b);
  const percentile = p => +sorted[Math.ceil(sorted.length*p)-1].toFixed(2);
  return { p50: percentile(.5), p95: percentile(.95) };
}

async function audit(browser, mobile) {
  const profile = mobile ? "mobile" : "desktop";
  const viewport = mobile ? { width:390, height:844 } : { width:1440, height:900 };
  const page = await browser.newPage({ viewport, hasTouch:mobile, isMobile:mobile, deviceScaleFactor:mobile ? 2 : 1 });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const seed = 42;
  await page.goto("http://127.0.0.1:3142/play?autopilot=1&debug=1&seed=" + seed);
  await page.waitForFunction(() => window.__turboShell?.stats()?.calls > 0 && document.querySelector('[data-testid=play]:enabled'));
  const report = await page.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    const resources = [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")];
    return {
      gpu: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
      settings: window.__turboShell.store.getState().settings,
      readyMs: Math.round(performance.now()),
      bytes: resources.reduce((sum,r) => sum+r.transferSize,0),
    };
  });
  assert(!report.gpu.includes("SwiftShader"));
  Object.assign(report,{ profile, seed, viewport, browser:browser.version(), levels:[], practice:[] });
  await page.addStyleTag({content:".tsg-debug{display:none!important}"});
  const click = locator => mobile ? locator.tap() : locator.click();
  const id = name => page.getByTestId(name);
  const shot = async (n,stage) => {
    if (art && stage === "finish" && n!==4) return;
    await page.waitForTimeout(stage === "menu" ? 900 : 450);
    await page.screenshot({path:dir+"/"+profile+"-"+n+"-"+stage+".jpg",quality:82,scale:"css"});
  };
  if (!art) for (let n=1;n<=12;n++) {
    await click(id("preview-"+n));
    await shot(n,"menu");
  }
  // Freeze simulation only between checkpoints. The renderer keeps running.
  await page.evaluate(() => {
    const {engine} = window.__turboShell;
    const frame = engine.frame.bind(engine);
    window.playing = false;
    window.hazards = {};
    const step = dt => {
      const {sim} = engine;
      const before = sim.d;
      frame(dt);
      const count = (type,d) => {
        if (before < d && d <= sim.d) window.hazards[type]=(window.hazards[type]??0)+1;
      };
      for (const o of sim.track.obstacles) count(o.type,o.d);
      for (const s of sim.track.segments) if (s.hole) count(s.kind,s.hole.to);
    };
    engine.frame = dt => step(window.playing ? dt : 0);
    window.advance = target => {
      let limit = 4000;
      while (engine.sim.d < target && !engine.sim.dead && limit-- > 0) step(.05);
      if (limit <= 0 || engine.sim.dead) throw Error("Stopped at "+engine.sim.d);
      frame(0);
      return {d:engine.sim.d, tick:engine.sim.tick, flying:engine.sim.flying};
    };
  });
  await click(id("play"));
  const advance = d => page.evaluate(target => window.advance(target), d);
  for (let n=1;n<=12;n++) {
    const start = (n-1)*2000;
    if (n>1) await click(id("next-level"));
    const opening = await advance(start+12);
    assert.equal(opening.flying,n===6 || n===9 || n===11);
    await shot(n,"start");
    await advance(start+1000);
    await shot(n,"middle");
    const sample = await page.evaluate(async () => {
      const { stats } = window.__turboShell;
      const times = [], calls = [];
      window.playing = true;
      await new Promise(resolve => {
        let last, first;
        function loop(now) {
          first ??= now;
          if (now-first>500 && last && now>last) {
            times.push(now-last);
            if (times.length%6===1) calls.push(stats().calls);
          }
          last=now;
          if (now-first < 3500) requestAnimationFrame(loop);
          else resolve();
        }
        requestAnimationFrame(loop);
      });
      window.playing = false;
      const {geometries,textures,dpr} = stats();
      return {times,calls,geometries,textures,dpr,heapMiB:Math.round(performance.memory.usedJSHeapSize/1048576)};
    });
    const {times,calls,...memory} = sample;
    assert(times.length > 10 && calls.every(c=>c>0));
    await advance(start+1975);
    await shot(n,"finish");
    const finish = await advance(start+2000);
    await id("level-complete").waitFor();
    report.levels.push({ n, tick:finish.tick, frames:times.length, fps:summary(times.map(t=>1000/t)), ms:summary(times), calls:summary(calls), ...memory });
    console.log(profile,n,report.levels.at(-1).fps);
  }
  report.hazards = await page.evaluate(()=>window.hazards);
  for (const kind of ["rock","barrier","log","branch","enemy","gap","river"]) assert(report.hazards[kind]>0);
  await click(page.getByRole("button",{name:"Main menu"}));
  if (!art) for (const n of [6,7,8,9,10,11,12]) {
    await click(id("preview-"+n));
    await click(page.getByRole("button",{name:/^Practice/i}));
    assert.equal(await page.evaluate(()=>window.__turboShell.engine.practice?.start),(n-1)*2000);
    await advance(n*2000);
    await page.getByText(/complete!/i).first().waitFor();
    assert.equal(await page.evaluate(()=>window.__turboShell.store.getState().records.length),0);
    report.practice.push(n);
    await click(page.getByRole("button",{name:"Main menu"}));
  }
  assert.deepEqual(errors,[]);
  await writeFile(dir+"/"+profile+".json",JSON.stringify(report,null,2)+"\n");
  await page.close();
}

const browser = await chromium.launch({channel:"chrome",args:["--enable-gpu","--enable-precise-memory-info"]});
try {
  for (const mobile of [false,true]) await audit(browser,mobile);
} finally { await browser.close(); }
