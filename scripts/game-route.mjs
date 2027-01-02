import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

// From obstacle silhouettes for seed 42 / v18. No Autopilot or
// generated route decisions. l/c/r = lanes, uppercase = jump, 1/2/3 = slide.
const choices = [
  "rR3RcCcrRrlllllclcclc1RrRrcclllLlLLLlcCrllclclRrlcllL2cccCcrrccCcClccrccllcccrlLlLlClrcrrRlcC2lclrrccrr",
  "rrr3lcllcclccc2crrllccLl1r3rrrcLlcCrlrllclllllllcr3cccLlrllrRrlL1CllllrlccCcCCCllcl2clclrccCl",
  "RrlrrclLccrcCcr2ccccrrrrrRc2lRrrRrcR3clcclLcCCcLllrcl3CcrRRrCcLccCcCLclccrrRcCCrRrrrrc",
  "cccCClcCccCClcllL1llLLlRrRlrCccllLlllclllLcCllCcrrcccc2lrlRrcrrcccllclrCccrRcRrccccC",
  "cclccl1LlllLLllccClllcrcrlCCc2rcRCccrr2cll1L2CcCCllcrrr33Rcl1lLL1l1Lrrllrrc2C2Cl1lCll",
  "C2C12lCcC2c2C32RrRrCrcRccr3CcCR2Cc32CC1cCr2cC2l1l1clL1c21lCcCR2rrcLcLc2R2Rc2llL1c2rRr22l",
  "cLl2clLcllrcclLcLrRcCCCrRRlrclLLlRRccCrRcc2cCC2ccRcr2clccrlcLllClllRcCrcCcClL",
  "Cr2cCl1ccll2llcCcCr3lcCC2llRRrrRcrrrr3cCCccrcClrrccrRRlLllccclcCllL2c2rRRc2cccL",
  "C2Lc32c2llc12c3CLcC2r32C1LcrCc2r2rr3crCRCc2rC2lRClCc2C2rrCRc3clC2LCLCcR2llcc2lC2c2c3c3",
  "cCCclCcrCrrcLcccClcclcLcrCrcrcllCclCRclcccrCcCcllclCCrccclCrclCrclCCRRrrCrcllCcCrccclc",
  "C2lccrCc2CcC1cC32Rr3crCl2LC1CCRccrc1ClLCcc2Cl2l2lcCC2l2r3CR23crc1cRcRccLlc1l2Cc2l1lCrC",
  "C".repeat(45) // Cloud Peaks has one path. Jump every gap, log and guardian.
];

const browser = await chromium.launch({channel:"chrome",args:["--enable-gpu"]});
try {
  for (const touch of [false,true]) {
    const page=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1440,height:900}});
    await page.goto("http://127.0.0.1:"+(process.env.GAME_PORT || 3142)+"/play?debug=1&seed=42");
    await page.waitForSelector('[data-testid=play]:enabled');
    await page.evaluate(()=>{
      const {engine}=window.__turboShell;
      if (engine.autopilot) throw Error("Autopilot enabled");
      window.step=engine.frame.bind(engine);
      engine.frame=()=>{};
    });
    const logs=[];
    for (const [level,line] of choices.entries()) {
      const start=page.getByTestId(level?"next-level":"play");
      if (touch) await start.tap();
      else await start.press("Enter");
      logs.push(await page.evaluate(({level,line,touch})=>{
        const {engine,store}=window.__turboShell;
        const {sim}=engine;
        const surface=document.querySelector('[data-testid=surface]');
        function send(code) {
          if (!touch) return window.dispatchEvent(new KeyboardEvent("keydown",{code}));
          const [x,y]={ArrowLeft:[-40,0],ArrowRight:[40,0],ArrowUp:[0,-40],ArrowDown:[0,40]}[code];
          for (const [type,clientX,clientY] of [["pointerdown",0,0],["pointermove",x,y],["pointerup",x,y]]) {
            surface.dispatchEvent(new PointerEvent(type,{pointerType:"touch",pointerId:1,bubbles:true,clientX,clientY}));
          }
        }
        const end=(level+1)*2000;
        const fromTick=sim.tick;
        let previous=level*2000, last="", repeats=0, maxSpace=0;
        const advance=d=>{
          while (sim.d<d && sim.tick-fromTick<14000 && !sim.dead && store.getState().phase==="running") window.step(1/60);
          if (sim.dead || sim.tick-fromTick>=14000) throw Error("Failed at "+sim.d+" "+sim.hit);
        };
        for(const choice of line) {
          const row=sim.track.obstacles.find(o=>o.d>previous);
          const segment=sim.track.segments.find(s=>s.hole && (s.hole.from+s.hole.to)/2>previous);
          const hole=segment?.hole;
          const center=hole?(hole.from+hole.to)/2:Infinity;
          const d=Math.min(row?.d??Infinity,center);
          if (d>=end) throw Error("Missing encounter at "+previous);
          const cells=sim.track.obstacles.filter(o=>o.d===d);
          const signature=d===center?segment.kind:cells.map(o=>o.lane+o.type).join(",");
          if (last===signature) repeats++;
          last=signature;
          maxSpace=Math.max(maxSpace,d-previous);
          const idx="lcrLCR123".indexOf(choice), lane=idx%3-1;
          const edge=d===center?hole.from:d;
          advance(edge-sim.speed*.65);
          for(let i=0;i<2 && sim.lane!==lane;i++) send(lane<sim.lane?"ArrowLeft":"ArrowRight");
          if(idx>=3) {
            advance(edge-sim.speed*(d===center ? .11 : .3));
            send(idx>=6?"ArrowDown":"ArrowUp");
          }
          advance(d);
          previous=d;
        }
        advance(end);
        if (store.getState().phase!=="cleared") throw Error("No finish");
        return {level:level+1,rows:line.length,seconds:+((sim.tick-fromTick)/60).toFixed(1),repeats,maxSpace:Math.round(maxSpace)};
      },{level,line,touch}));
    }
    await page.getByTestId("next-level").click();
    const run=await page.evaluate(()=>{
      const {store}=window.__turboShell;
      for(let i=0;i<300 && !store.getState().lastRun;i++) window.step(.1);
      return store.getState().lastRun;
    });
    assert(run?.replay && run.distance>=24000);
    const goals=page.getByTestId("goals");
    await goals.waitFor();
    assert.match(await goals.innerText(),/This run/i);
    await page.reload();
    await goals.waitFor();
    const progress=await goals.locator("progress").evaluateAll(nodes=>nodes.map(n=>n.value));
    assert.deepEqual(progress,[Math.min(run.coins,2500),12]);
    console.table(logs);
    console.log(touch?"touch":"keyboard",run.distance,run.score,run.replay.inputs.length);
    await writeFile("tmp/route-"+(touch?"touch":"keyboard")+".json",JSON.stringify(run));
    await page.close();
  }
} finally { await browser.close(); }
