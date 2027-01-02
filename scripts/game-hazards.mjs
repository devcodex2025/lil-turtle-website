import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";

const browser = await chromium.launch({channel:"chrome",args:["--enable-gpu"]});
const dir="tmp/game-hazards";
const port=Number(process.env.GAME_PORT ?? 3142);
await mkdir(dir,{recursive:true});
try {
  for (const touch of [false,true]) {
    const page = await browser.newPage({viewport:touch?{width:390,height:844}:{width:1440,height:900},
      hasTouch:touch,isMobile:touch,reducedMotion:"reduce"});
    const name=touch?"touch":"keyboard";
    const shot = action=>page.screenshot({path:dir+"/"+name+"-"+action+".jpg",quality:80});
    await page.goto("http://127.0.0.1:"+port+"/play?debug=1&seed=42");
    await page.waitForSelector('[data-testid=play]:enabled');
    await page.addStyleTag({content:".tsg-debug,nextjs-portal{display:none!important}"});
    await page.evaluate(()=>{
      const {engine,store}=window.__turboShell;
      if (!store.getState().settings.reducedMotion) throw Error("Missing reduced motion");
      const frame=engine.frame.bind(engine);
      let next = false;
      engine.frame=dt=>{
        frame(next ? dt : 0);
        if (next) window.latency=performance.now()-window.startInput;
        next=false;
      };
      window.runTo=d=>{
        for(let i=0;i<600 && engine.sim.d<d && !engine.sim.dead;i++) frame(1/60);
        frame(0);
      };
      window.addEventListener(matchMedia("(pointer: coarse)").matches?"pointermove":"keydown",()=>{
        window.startInput=performance.now();
      },true);
      const input=engine.input.bind(engine);
      engine.input=a=>{
        input(a);
        next=true;
      };
    });
    await page.getByTestId("play").click();
    await page.evaluate(()=>window.runTo(42));
    const hint=page.getByTestId("hint");
    await page.waitForTimeout(550);
    await shot("lane");
    assert.equal(await hint.count(),0);
    const left=await page.evaluate(()=>window.__turboShell.engine.sim.track.route[0].lane<0);
    if (touch) {
      const cdp=await page.context().newCDPSession(page);
      for(const [type,touchPoints] of [["touchStart",[{x:200,y:420}]],["touchMove",[{x:left?130:270,y:420}]],["touchEnd",[]]])
        await cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
    } else await page.keyboard.press(left?"ArrowLeft":"ArrowRight");
    await page.waitForFunction(()=>window.latency!==undefined);
    const latency=await page.evaluate(()=>window.latency);
    assert(latency>=0 && latency<50);
    await page.evaluate(()=>window.runTo(67));
    await page.waitForTimeout(200);
    assert.equal(await hint.count(),0);
    await shot("jump");
    await page.evaluate(()=>window.runTo(83));

    await page.waitForFunction(()=>window.__turboShell.engine.sim.dead);
    await page.getByText(/Log · Jump/).first().waitFor({timeout:2000});
    await shot("impact");
    console.log(name,latency,"ms dispatch to next engine frame, no HUD prompts before impact, crash feedback OK");
    await page.close();
  }
} finally { await browser.close(); }
