import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CONFIG } from "../core/config";
import { ENEMIES, enemyDistance, enemyX } from "../core/enemies";
import { LEVELS, levelAt } from "../core/levels";
import type { GameEvent } from "../core/types";
import type { Simulation } from "../core/simulation";
import type { Location } from "./locations";
import { Parts } from "./parts";
import { swell } from "./waves";

const ink = "#170f2d", cream = "#fffad8", gold = "#ffb419";
const oval = (x:number,y:number,z:number) => new T.SphereGeometry(1,12,8).scale(x,y,z);
const box = (x:number,y:number,z:number) => new RoundedBoxGeometry(x,y,z,1,0.045);
const spike = (r:number,h:number) => new T.ConeGeometry(r,h,8);
const colors: Record<Location,string> = {
  jungle:"#f83b27", city:"#ff9316", alpine:"#b4edff", ocean:"#ffba11",
  temple:"#00b69a", sky:"#743be2", skyline:"#ed365e", circuit:"#ff7721", reef:"#e64584", peaks:"#af6444", lagoon:"#db2459", noel:"#effaff",
};

// All rivals face the oncoming rider. Group each moving limb separately
// so claws, flippers, wings and fists rotate about their own attachment points.
function creature(location:Location, material:T.Material, shadows:boolean) {
  const root = new T.Group();
  root.name = "enemy-" + ENEMIES[location];
  const body = new Parts(), paint = colors[location];
  const crab = location === "jungle" || location === "lagoon";
  const armored = location === "city" || location === "circuit" || location === "peaks" || location === "temple";
  const bat = location === "sky" || location === "skyline", fish = location === "ocean" || location === "reef";
  const pirate = location === "lagoon";
  function mesh(parts: Parts) {
    const m = new T.Mesh(parts.finish(), material);
    m.castShadow = shadows;
    m.receiveShadow = true;
    root.add(m);
    return m;
  }
  if (armored) {
    body.add(box(1,0.8,0.78),paint,0,0.56,0);
    body.add(box(0.95,0.38,0.15),ink,0,0.64,0.36);
    if (location === "circuit") {
      for(const side of [-1,1]) {
        body.add(new T.CylinderGeometry(.19,.19,.17,12).rotateZ(Math.PI/2),ink,side*.5,.19,0);
        body.add(box(.1,.18,.8),cream,side*.32,.92,0);
      }
    } else if (location === "city") {
      body.add(new T.CylinderGeometry(0.03,0.03,0.21,8),ink,0,1,0);
      body.add(oval(0.09,0.09,0.09),"#ff245e",0,1.14,0);
    } else {
      body.add(box(1.15,0.15,0.92),gold,0,0.94,0);
      body.add(new T.OctahedronGeometry(0.17),"#e70059",0,1,0.43);
    }
  } else {
    body.add(oval(0.54,crab ? 0.34 : 0.49,0.45),paint,0,0.55,0);
    body.add(oval(0.37,0.19,0.16),fish || location === "noel" ? cream : crab ? "#ff9048" : "#9673dd",0,0.37,0.26);
  }
  // Snarl, triangular teeth and sloping brows read even at a distance.
  body.add(oval(0.265,0.11,0.045),ink,0,0.37,0.432);
  const limbs = [-1,1].map(side => {
    const arm = new Parts();
    const x = side*0.205, eyeY = crab ? 0.78 : 0.67;
    const patch = pirate && side < 0;
    body.add(oval(0.18,0.194,0.11),ink,x,eyeY,0.38);
    if (!patch) {
      body.add(oval(0.146,0.162,0.082),armored || bat ? "#ffdf34" : cream,x,eyeY,0.434);
      body.add(oval(0.064,0.1,0.034),ink,x*0.78,eyeY-0.02,0.5);
      body.add(oval(0.024,0.026,0.015),cream,x*0.78+0.02,eyeY+0.012,0.53);
    }
    body.add(box(0.41,0.088,0.09).rotateZ(side*0.33),ink,x,eyeY+0.11,0.51);
    body.add(spike(0.061,0.137).rotateZ(Math.PI),cream,side*0.14,0.362,0.474);

    if (crab) {
      for (let leg=-1; leg<=1; leg++) {
        body.add(new T.CapsuleGeometry(0.057,0.39,3,7).rotateZ(side*0.8),paint,
          side*(0.435-leg*0.055),0.197,leg*0.216);
      }
      arm.add(oval(0.22,0.074,0.088),ink,side*0.13,0,0);
      arm.add(oval(0.196,0.18,0.19),paint,side*0.29,0.06,0.06);
      for (const tip of [-1,1]) {
        arm.add(spike(0.092,0.23).rotateZ(-tip*0.22),paint,side*0.29+tip*0.105,0.237,0.065);
      }
    } else if (bat) {
      body.add(spike(0.16,0.39).rotateZ(-side*0.38),paint,side*0.34,0.99,0);
      const wing = new T.Shape();
      wing.moveTo(0,0);
      wing.quadraticCurveTo(side*0.25,0.38,side*0.68,0.27);
      wing.lineTo(side*0.55,-0.19);
      wing.quadraticCurveTo(side*0.38,-0.02,side*0.3,-0.25);
      wing.quadraticCurveTo(side*0.18,-0.12,0,-0.28);
      wing.closePath();
      arm.add(new T.ExtrudeGeometry(wing,{depth:0.05,bevelSize:0.018,bevelThickness:0.018,bevelSegments:1,curveSegments:5}),
        "#ae5bff",0,0,0);
      arm.add(oval(0.36,0.05,0.06).rotateZ(side*0.38),ink,side*0.31,0.17,0.07);
    } else if (fish) {
      arm.add(oval(0.29,0.18,0.087),"#ed4313",side*0.185,0,-0.02);
      for (let i=0; i<4; i++) {
        const angle = side*(0.27+i*0.62);
        body.add(spike(0.085,0.21).rotateZ(-angle),cream,Math.sin(angle)*0.575,0.55+Math.cos(angle)*0.54,0);
      }
    } else {
      const detail = armored ? ink : "#2266ac";
      body.add(oval(0.203,0.15,0.26),detail,side*0.274,0.145,0.04);
      arm.add(oval(0.216,0.12,0.13),detail,side*0.1,0,0);
      arm.add(box(0.32,0.38,0.44),armored ? gold : "#eeffff",side*0.27,0,0.12);
      if (location === "alpine") {
        body.add(spike(0.145,0.38).rotateZ(-side*0.53),detail,side*0.35,0.94,0.01);
      }
    }
    const limb = mesh(arm);
    limb.position.set(side*0.405,bat ? 0.65 : 0.5,0.05);
    return limb;
  });
  if (pirate) {
    body.add(oval(0.54,0.189,0.425),ink,0,0.91,0);
    body.add(oval(0.52,0.07,0.43),"#fa3141",0,0.994,0);
    body.add(oval(0.13,0.13,0.055),gold,0,1.007,0.412);
  }
  if (location === "noel") {
    body.add(new T.CylinderGeometry(0.48,0.48,0.08,16),ink,0,0.98,0);
    body.add(new T.CylinderGeometry(0.32,0.31,0.32,16),ink,0,1.16,0);
    body.add(new T.CylinderGeometry(0.33,0.33,0.09,16),"#ef1940",0,1.07,0);
    body.add(spike(0.09,0.36).rotateX(Math.PI/2),"#ff7015",0,0.54,0.6);
    body.add(oval(0.5,0.08,0.44),"#ef1940",0,0.23,0);
  }
  mesh(body);
  const stars = new T.Group();
  stars.name = "stun-stars";
  stars.visible = false;
  const star = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? 0.075 : 0.17;
    if (i === 0) star.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else star.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  star.closePath();
  for (let i = 0; i < 3; i++) {
    const parts = new Parts();
    parts.add(new T.ExtrudeGeometry(star, {depth: 0.04, bevelEnabled: false}), gold, 0, 0, 0);
    stars.add(new T.Mesh(parts.finish(), material));
  }
  root.add(stars);
  return {root, limbs, stars};
}

/** Encounters are five rows apart, so only the nearest challenger is in range. */
export class EnemyPool {
  private readonly pivot = new T.Vector3();
  private hit: { sim: Simulation; tick: number; stage: number; x: number; z: number; side: number } | null = null;
  private readonly models: ReturnType<typeof creature>[];

  constructor(parent:T.Group,material:T.Material,shadows:boolean) {
    this.models = LEVELS.map(({location}) => {
      const model = creature(location,material,shadows);
      model.root.visible = false;
      parent.add(model.root);
      return model;
    });
  }

  knockAway(sim: Simulation, event: GameEvent) {
    // Knock the rival toward the nearest verge, away from the next lane.
    const side = Math.sign(Math.abs(event.x) > 1 ? event.x : event.x - sim.x) || 1;
    this.hit = { sim, tick: sim.tick, stage: levelAt(event.d), x: event.x, z: sim.d - event.d, side };
  }

  update(sim:Simulation, distance:number, stage:number, time:number, reducedMotion = false) {
    for (const model of this.models) {
      model.root.visible = false;
      model.stars.visible = false;
    }
    if (this.hit) {
      const { sim: source, tick, stage: course, x, z, side } = this.hit;
      const t = (sim.tick - tick) * CONFIG.step / 0.56;
      if (sim === source && stage === course && !reducedMotion && t >= 0 && t < 1) {
        const { root, limbs } = this.models[stage];
        root.visible = true;
        root.scale.setScalar(1 - T.MathUtils.smoothstep(t, 0.62, 1));
        root.rotation.set(-t * 2.4, side * t * 1.2, -side * t * Math.PI * 2.5);
        // Rotate about the belly instead of the feet while the centre follows a parabola.
        this.pivot.set(0, 0.55 * root.scale.y, 0).applyQuaternion(root.quaternion);
        root.position.set(x + side * 5.5 * t, 0.65 + 7.6 * t * (1-t), z - 2.6 * t).sub(this.pivot);
        limbs[0].rotation.z = -1.1;
        limbs[1].rotation.z = 1.1;
        return;
      }
      this.hit = null;
    }
    const o = sim.track.obstacles.find(item => item.type === "enemy" && !item.broken &&
      (item.stunned?.d ?? item.d) >= distance - (item.stunned ? CONFIG.track.behind : 1.1) &&
      item.d < distance + 70 && levelAt(item.d) === stage);
    if (!o) return;
    const {root,limbs,stars} = this.models[stage];
    if (o.stunned) {
      const { tick, x, d } = o.stunned;
      const phase = reducedMotion ? 0 : (sim.tick - tick) * CONFIG.step * 4;
      root.visible = stars.visible = true;
      root.position.set(x, 0, distance - d);
      root.scale.set(1.08, 0.72, 1.08);
      root.rotation.set(0, 0, reducedMotion ? 0 : Math.sin(phase) * 0.06);
      limbs.forEach((limb, i) => limb.rotation.set(0, 0, i ? 0.4 : -0.4));
      stars.children.forEach((star, i) => {
        const angle = phase + i * Math.PI * 2 / 3;
        star.position.set(Math.cos(angle) * 0.62, 1.85, Math.sin(angle) * 0.4);
        star.rotation.z = reducedMotion ? 0 : -phase;
      });
      return;
    }
    const location = LEVELS[stage].location;
    const bat = location === "sky" || location === "skyline", fish = location === "ocean" || location === "reef";
    const x = enemyX(o.lane,o.id,sim.tick);
    const d = enemyDistance(o.d,distance);
    const phase = sim.tick * CONFIG.step * 4.2 + o.id;
    const charge = 1 - T.MathUtils.smoothstep(d-distance,1,16);
    const stride = reducedMotion ? 0 : Math.sin(phase * (bat ? 3 : 2));
    const lift = location === "reef" ? .06 : fish ? swell(x,d,time) : bat ? 0.15 : 0;
    root.visible = true;
    root.position.set(x,lift + (stride+1)*(bat ? 0.068 : 0.028),distance-d);
    root.scale.setScalar(1);
    root.rotation.set(charge*0.11, reducedMotion ? 0 : Math.cos(phase)*0.19, 0);
    limbs.forEach((limb,i) => {
      const side = i ? 1 : -1;
      limb.rotation.z = bat || fish ? side*stride*0.69 : side*charge*0.77 + stride*0.31;
      limb.rotation.y = -side * charge * 0.58;
    });
  }

  dispose() {
    for (const {root} of this.models) {
      root.traverse(mesh => {
        if (mesh instanceof T.Mesh) mesh.geometry.dispose();
      });
    }
  }
}
