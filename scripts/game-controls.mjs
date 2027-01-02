import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({channel:"chrome",args:["--enable-gpu"]});
try {
  for (const mobile of [false,true]) {
    const page = await browser.newPage({
      viewport:mobile ? {width:390,height:844} : {width:1440,height:900},
      isMobile:mobile, hasTouch:mobile
    });
    const errors = [];
    page.on("pageerror",e=>errors.push(e.message));
    const id = name => page.getByTestId(name);
    const press = locator => mobile ? locator.tap() : locator.press("Enter");
    const cdp = await page.context().newCDPSession(page);
    async function swipe(target,key) {
      if (!mobile) return page.keyboard.press(key);
      const box = await target.boundingBox();
      const x=box.x+box.width/2, y=box.y+box.height/2;
      const [dx,dy] = {ArrowLeft:[-55,0],ArrowRight:[55,0],ArrowUp:[0,-55],ArrowDown:[0,55]}[key];
      for (const [type,touchPoints] of [["touchStart",[{x,y}]],["touchMove",[{x:x+dx,y:y+dy}]],["touchEnd",[]]]) {
        await cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
      }
    }
    await page.goto("http://127.0.0.1:3142/play?debug=1&seed=42&preview=6",{timeout:90000});
    await page.waitForSelector('[data-testid=play]:enabled',{timeout:90000});
    assert.match(await id("play").innerText(),/Palm Bay/i);
    assert(await page.getByText(/Practice doesn’t count/).isVisible());
    await press(page.getByText("Replay riding lessons"));
    for (const key of ["ArrowLeft","ArrowUp","ArrowDown","Shift","ArrowUp","ArrowDown"]) {
      if (key==="Shift" && mobile) await page.getByLabel("Activate Turbo").tap();
      else await swipe(id("lesson-pad"),key);
    }
    await page.getByText("All six moves complete").waitFor({timeout:3000});
    await press(page.getByText("Back to menu"));
    await press(id("play"));
    await id("hud").waitFor();
    assert(await page.evaluate(()=>window.__turboShell.engine.sim.d<100));
    await press(id("pause"));
    await id("resume").waitFor();
    const tick = () => page.evaluate(()=>window.__turboShell.engine.sim.tick);
    const before = await tick();
    await page.waitForTimeout(200);
    assert.equal(await tick(),before);
    await press(id("resume"));
    await page.waitForFunction(t=>window.__turboShell.engine.sim.tick>t,before);
    for (const key of ["ArrowRight","ArrowUp","ArrowDown"]) await swipe(id("surface"),key);
    await page.evaluate(()=>{window.__turboShell.engine.sim.charge=100;});
    if (mobile) await id("turbo").tap();
    else await page.keyboard.press("Shift");
    const inputs = await page.evaluate(()=>window.__turboShell.engine.sim.inputs.map(i=>i[1]));
    assert.deepEqual(inputs,["right","jump","slide","turbo"]);
    await page.reload();
    await page.waitForSelector('[data-testid=play]:enabled');
    await press(page.getByRole("button",{name:/Practice flight/}));
    await id("hud").waitFor();
    assert(await page.evaluate(()=>window.__turboShell.engine.sim.flying));
    await swipe(id("surface"),"ArrowUp");
    await page.waitForFunction(()=>window.__turboShell.engine.sim.y>0.3);
    await swipe(id("surface"),"ArrowDown");
    await page.waitForFunction(()=>window.__turboShell.engine.sim.y<-.3);
    assert.deepEqual(errors,[]);
    console.log(mobile?"touch":"keyboard","lessons, Palm Bay, pause, resume, inputs, reload, flight OK");
    await page.close();
  }
} finally { await browser.close(); }
