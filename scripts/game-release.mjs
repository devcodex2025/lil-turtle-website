import { chromium } from "playwright";
import assert from "node:assert/strict";
import {createRequire} from "node:module";

const browser=await chromium.launch({channel:"chrome",args:["--enable-gpu"]});
const violations=[];
try {
  for (const mobile of [false,true]) {
    const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    const id=name=>page.getByTestId(name);
    const click=locator=>mobile?locator.tap():locator.click();
    let offline=true;
    await page.route("**/api/turbo-shell/scores",route=>{
      if(offline) return route.abort();
      if(route.request().method()==="POST") return route.fulfill({status:503,json:{}});
      return route.fulfill({json:[]});
    });
    await page.goto("http://127.0.0.1:3142/play?debug=1&seed=42");
    await page.waitForSelector('[data-testid=play]:enabled');
    await page.addScriptTag({path:createRequire(import.meta.url).resolve("axe-core/axe.min.js")});
    async function check(name,selector) {
      await page.waitForTimeout(350);
      const issues=await page.evaluate(async selector=>{
        const target=document.querySelector(selector);
        const results=await window.axe.run(target,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}});
        return results.violations.map(v=>[v.id,v.nodes.map(n=>n.target.join(" ")).slice(0,3)]);
      },selector);
      if (issues.length) violations.push({mobile,name,issues});
      console.log(mobile?"touch":"keyboard",name,JSON.stringify(issues));
    }
    await check("menu",".tsg-root");
    await click(id("open-settings"));
    const dialog=page.getByRole("dialog");
    await check("settings","[role=dialog]");
    assert(await dialog.evaluate(d=>d.contains(document.activeElement)));
    if (!mobile) {
      await id("quality-high").press("ArrowRight");
      assert.equal(await id("quality-ultra").getAttribute("aria-checked"),"true");
    }
    for (const q of mobile?["low","medium"]:["ultra","high"]) {
      await click(id("quality-"+q));
      await page.waitForFunction(q=>window.__turboShell.store.getState().settings.quality===q && window.__turboShell.stats()?.calls>0,q);
      assert.equal(await id("quality-"+q).getAttribute("aria-checked"),"true");
    }
    await click(id("set-reducedMotion"));
    await page.keyboard.press("Tab");
    assert(await dialog.evaluate(d=>d.contains(document.activeElement)));
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
    await click(id("play"));
    await id("hud").waitFor();
    await check("hud",".tsg-hud");
    await page.evaluate(()=>{for(let i=0;i<100;i++) window.__turboShell.engine.frame(.1);});
    await id("game-over").waitFor();
    await check("result","[role=dialog]");
    await click(id("to-menu"));
    await page.reload();
    await page.waitForSelector('[data-testid=play]:enabled');
    assert(await page.evaluate(()=>window.__turboShell.store.getState().settings.reducedMotion));
    await click(id("open-leaderboard"));
    await page.getByText(/Shared scores unavailable/).waitFor();
    await click(page.getByRole("button",{name:/My best/}));
    await id("records").waitFor();
    await page.getByText(/Already shared/).click();
    await page.getByLabel("Public nickname").fill("Tester");
    await page.getByLabel("X post link").fill("https://x.com/test/status/123");
    offline=false;
    await click(page.getByRole("button",{name:"Post score"}));
    await page.getByText(/Leaderboard offline/).waitFor();
    assert(await id("records").isVisible());
    assert.deepEqual(errors,[]);
    console.log("Offline read, local record, 503 submission and persistence OK");
    await page.close();
  }
  assert.deepEqual(violations,[]);
} finally { await browser.close(); }
