import { chromium } from "playwright";
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";

const browser=await chromium.launch({channel:"chrome",args:["--enable-gpu","--enable-precise-memory-info"]});
const extended=process.argv.includes("--extended");
const report={};
try {
  for (const mobile of [false,true]) {
    const profile=mobile?"mobile":"desktop";
    const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,
      viewport:mobile?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:mobile?2:1});
    const cdp=await page.context().newCDPSession(page);
    await page.goto("http://127.0.0.1:3142/play?debug=1&autopilot=1&seed=42");
    await page.waitForSelector('[data-testid=play]:enabled');
    const results=[];
    for(let pass=1;pass<=(extended?10:5);pass++) {
      const ticks=await page.evaluate(async steps=>{
        const {engine,store}=window.__turboShell;
        const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        engine.start();
        for(let i=0;i<12;i++) {
          while(store.getState().phase==="running" && !engine.sim.dead) {
            for(let j=0;j<steps && store.getState().phase==="running";j++) engine.frame(.1);
            await next();
          }
          if (store.getState().phase!=="cleared") throw Error("Run failed at "+engine.sim.d);
          await next();
          if (i<11) engine.resume();
        }
        const ticks=engine.sim.tick;
        engine.toMenu();
        await next();
        return ticks;
      },extended?42:14);
      await page.waitForTimeout(1100);
      await cdp.send("HeapProfiler.collectGarbage");
      const {usedSize}=await cdp.send("Runtime.getHeapUsage");
      const counters=await page.evaluate(()=>{
        const {geometries,textures,programs,segments}=window.__turboShell.stats();
        return {geometries,textures,programs,segments};
      });
      const row={pass,ticks,heapMiB:+(usedSize/1048576).toFixed(2),...counters};
      console.log(profile,JSON.stringify(row));
      results.push(row);
    }
    report[profile]=results;
    await page.close();
  }
  await writeFile(extended?"docs/quality/extended.json":"docs/quality/soak.json",JSON.stringify(report,null,2)+"\n");
  for (const results of Object.values(report)) {
    const warm=results[extended?4:1], last=results.at(-1);
    assert(last.heapMiB<=warm.heapMiB*1.05);
    for (const key of ["geometries","textures","programs","segments"]) assert.deepEqual(last[key],warm[key]);
  }
} finally { await browser.close(); }
