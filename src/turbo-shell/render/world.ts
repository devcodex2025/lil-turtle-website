import { peakPath, peaksScenery } from "./peaks";
import { bubbles, reefArch, reefObstacle } from "./reef";
import { alignObstacle } from "./obstacles";
import { Waypoints } from "./waypoints";
import { EnemyPool } from "./enemies";
import { FinishGate } from "./finish";
import { airGate, airGateFrame, rooftopSupport } from "./airplane";
import { CoinPool } from "./coins";
import { inFlight, isFlightRide, LEVELS } from "../core/levels";
import { circuitObstacle, landmarks, snowDrift, type Location } from "./locations";
import { launchPad } from "./skate";
import * as THREE from "three";
import { CONFIG } from "../core/config";
import type { Simulation } from "../core/simulation";
import type { StaticObstacle, Segment, SegmentKind } from "../core/types";
import type { PropLibrary } from "./assets";
import { waterfallSheet, buildTemplate, FAR_SUFFIX, propParts, VARIANTS, type Template } from "./landscape";
import type { MaterialSet } from "./materials";
import type { Quality } from "./quality";

const LANE = CONFIG.track.laneWidth;
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const euler = new THREE.Euler();
const scale = new THREE.Vector3(1, 1, 1);

/** A pooled, reusable copy of a template. GPU buffers are shared with the template. */
class SegmentView {
  readonly group = new THREE.Group();
  segment: Segment | null = null;
  private readonly scenery = new THREE.Group();
  private readonly landmark: THREE.Mesh;
  private readonly terrain: THREE.Mesh;
  private readonly water: THREE.Mesh;
  private readonly sheets: THREE.Mesh[] = [];
  private readonly lods: { mesh: THREE.InstancedMesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry | null; count: number; farCount: number; shadow: boolean }[] = [];
  private far: boolean | null = null;

  constructor(readonly key: string, template: Template, library: PropLibrary, materials: MaterialSet, quality: Quality) {
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, receive: boolean) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = receive;
      this.group.add(mesh);
      return mesh;
    };
    this.terrain = add(template.terrain, materials.terrain, true);
    this.group.add(this.scenery);
    this.landmark = add(template.terrain, materials.solid, true);
    this.landmark.visible = false;
    this.water = add(template.water, materials.water, true);
    this.water.renderOrder = 1;
    for (const sheet of template.sheets) {
      if (sheet.material === "shaft" && !quality.lightShafts) continue;
      const mesh = add(sheet.geometry, materials[sheet.material], false);
      mesh.renderOrder = sheet.material === "shaft" ? 4 : 3;
      this.sheets.push(mesh);
    }
    for (const p of template.props) {
      const count = p.scatter ? Math.ceil(p.count * quality.foliage) : p.count;
      const farParts = library[p.prop + FAR_SUFFIX];
      propParts(library, p.prop).forEach((part, i) => {
        const mesh = new THREE.InstancedMesh(part.geometry, materials[part.material], 0);
        mesh.name = p.prop;
        mesh.instanceMatrix = p.matrices;
        if (part.material !== "glow") mesh.instanceColor = p.colors;
        mesh.count = count;
        mesh.castShadow = p.castShadow && quality.shadows;
        mesh.receiveShadow = part.material !== "glow";
        mesh.computeBoundingSphere();
        mesh.boundingSphere!.radius += 8;
        this.scenery.add(mesh);
        this.lods.push({
          mesh, near: part.geometry, far: farParts?.[i].geometry ?? null, count,
          // Grass is sub-pixel by then; flowers still read as dots of colour.
          farCount: p.prop.startsWith("grass") ? 0 : p.scatter ? Math.ceil(count * 0.6) : count,
          shadow: mesh.castShadow,
        });
      });
    }
  }

  dress(geometry: THREE.BufferGeometry | undefined, hideGround: boolean) {
    this.terrain.visible = !hideGround;
    this.landmark.visible = !!geometry;
    if (geometry) this.landmark.geometry = geometry;
    this.scenery.visible = !geometry && !hideGround;
    this.water.visible = !hideGround && (!geometry || this.segment?.kind === "river");
    for (const sheet of this.sheets) sheet.visible = !geometry && !hideGround;
  }

  /** Beyond the preset's LOD distance: simpler meshes, no grass, no shadow casting. */
  setFar(far: boolean): void {
    if (far === this.far) return;
    this.far = far;
    for (const l of this.lods) {
      l.mesh.geometry = far && l.far ? l.far : l.near;
      l.mesh.count = far ? l.farCount : l.count;
      l.mesh.visible = l.mesh.count > 0;
      l.mesh.castShadow = l.shadow && !far;
    }
  }
}

/** Instances rewritten each frame from live simulation objects. */
class DynamicProps {
  readonly meshes: THREE.InstancedMesh[];
  private count = 0;

  constructor(parent: THREE.Object3D, library: PropLibrary, name: string, materials: MaterialSet, private readonly capacity: number, shadows: boolean) {
    this.meshes = propParts(library, name).map((part) => {
      const mesh = new THREE.InstancedMesh(part.geometry, materials[part.material], capacity);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = shadows;
      mesh.receiveShadow = part.material === "solid";
      mesh.frustumCulled = false;
      mesh.count = 0;
      parent.add(mesh);
      return mesh;
    });
  }
  begin(): void {
    this.count = 0;
  }
  add(m: THREE.Matrix4): void {
    if (this.count >= this.capacity) return;
    for (const mesh of this.meshes) mesh.setMatrixAt(this.count, m);
    this.count++;
  }
  end(): void {
    for (const mesh of this.meshes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      if (this.count > 0) mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

// Wrap a single field of flakes around the camera as the course scrolls.
function snowfall() {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(420 * 3), 3);
  geometry.setAttribute("position", positions);
  const material = new THREE.PointsMaterial({size:0.075, transparent:true, opacity:0.84, depthWrite:false});
  const flakes = new THREE.Points(geometry,material);
  flakes.frustumCulled = false;
  function update(time:number,distance:number) {
    for (let i=0;i<positions.count;i++) {
      const x = (i*7.8123)%22-11 + Math.sin(time+i)*0.58;
      const y = 10 - (i*6.172 + time*(1.2+i%5*0.2))%10;
      const z = (i*17.217 + distance)%34-32;
      positions.setXYZ(i,x,y,z);
    }
    positions.needsUpdate = true;
  }
  return {flakes,update};
}

export class WorldView {
  private readonly path: DynamicProps;
  private readonly ravine: DynamicProps;
  private readonly ridge: DynamicProps[];
  private readonly cascades: DynamicProps;
  private readonly waypoints: Waypoints;
  private readonly bubbles = bubbles();
  private readonly reefGates: Record<StaticObstacle, DynamicProps>;
  private readonly reefFrames: DynamicProps;
  private readonly snow = snowfall();
  readonly root = new THREE.Group();
  private readonly scenery = new Map<Location, THREE.BufferGeometry[]>();
  private readonly templates = new Map<string, Template>();
  private readonly free = new Map<string, SegmentView[]>();
  private readonly active = new Map<number, SegmentView>();
  private readonly circuit: Record<"log"|"rock"|"barrier",DynamicProps>;
  private readonly obstacles: Record<StaticObstacle, DynamicProps>;
  private readonly rooftops: DynamicProps;
  private readonly cityFrames: DynamicProps;
  private readonly gateFrames: DynamicProps;
  private readonly gates: Record<StaticObstacle, DynamicProps>;
  readonly enemies: EnemyPool;
  private readonly finish: FinishGate;
  private readonly drift: DynamicProps;
  private readonly coins: CoinPool;
  private readonly orbs: DynamicProps;
  private readonly bridges: DynamicProps;
  private readonly ramps = Array.from({length: 6}, launchPad);
  private readonly prelude: SegmentView;
  private source: Simulation | null = null;

  constructor(private readonly library: PropLibrary, private readonly materials: MaterialSet, private readonly quality: Quality) {
    const dyn = (name: string, capacity: number, shadows = quality.shadows) => new DynamicProps(this.root, library, name, materials, capacity, shadows);
    for (const type of ["log","rock","barrier","branch"] as const) alignObstacle(type,library["ob_"+type]);
    this.obstacles = { log: dyn("ob_log", 30), rock: dyn("ob_rock", 30), branch: dyn("ob_branch", 30), barrier: dyn("ob_barrier", 30) };
    library.peak_path=[{geometry:peakPath(false),material:"solid"}];
    library.peak_gap=[{geometry:peakPath(true),material:"solid"}];
    library.peak_falls=[{geometry:waterfallSheet(0,0,3.4,5.06,-18,0),material:"waterfall"}];
    this.path=dyn("peak_path",8,false);
    this.ravine=dyn("peak_gap",8,false);
    this.ridge=[0,1].map(i=>{
      const name = "peak_ridge_"+i;
      library[name]=[{geometry:peaksScenery(i,true),material:"solid"}];
      return dyn(name,3,false);
    });
    this.cascades=dyn("peak_falls",16,false);
    const racing = (type:"log"|"rock"|"barrier") => {
      const name = "circuit_" + type;
      library[name] = [{geometry:circuitObstacle(type),material:"solid"}];
      return dyn(name,30);
    };
    this.circuit = {log:racing("log"),rock:racing("rock"),barrier:racing("barrier")};
    const reef = (type: StaticObstacle) => {
      const name="reef_"+type;
      library[name]=[{geometry:reefObstacle(type),material:"solid"}];
      return dyn(name,30,false);
    };
    this.reefGates={log:reef("log"),branch:reef("branch"),rock:reef("rock"),barrier:reef("barrier")};
    library.reef_frame=[{geometry:reefArch(),material:"solid"}];
    this.reefFrames=dyn("reef_frame",30,false);
    this.root.add(this.bubbles.mesh);
    const gate = (type: StaticObstacle) => {
      const name = "air_" + type;
      library[name] = [{geometry: airGate(type), material:"solid"}];
      return dyn(name,30,false);
    };
    this.gates = {log:gate("log"), branch:gate("branch"), rock:gate("rock"), barrier:gate("barrier")};
    library.air_frame = [{geometry:airGateFrame(),material:"solid"}];
    library.city_frame = [{geometry:airGateFrame(true),material:"solid"}];
    library.rooftop = [{geometry:rooftopSupport(),material:"solid"}];
    this.rooftops = dyn("rooftop",90,false);
    this.cityFrames = dyn("city_frame",30,false);
    this.gateFrames = dyn("air_frame",30,false);
    library.snow_drift = [{geometry:snowDrift(),material:"solid"}];
    this.drift = dyn("snow_drift",30);
    this.coins = new CoinPool(this.root);
    this.orbs = dyn("energy", 10, false);
    this.enemies = new EnemyPool(this.root, materials.solid, quality.shadows);
    this.waypoints = new Waypoints(materials.solid);
    this.root.add(this.waypoints.root);
    this.finish = new FinishGate(materials);
    this.root.add(this.finish.root,this.snow.flakes,...this.ramps);
    this.bridges = dyn("bridge", 8);
    for (const kind of Object.keys(VARIANTS) as SegmentKind[]) {
      for (let v = 0; v < VARIANTS[kind]; v++) this.templates.set(`${kind}:${v}`, buildTemplate(kind, v));
    }
    // Pre-build one view of each so nothing is allocated mid-run.
    for (const key of this.templates.keys()) this.release(this.create(key));
    this.prelude = this.create("jungle:3");
    this.prelude.setFar(false);
  }

  get stats() {
    let pooled = 0;
    for (const list of this.free.values()) pooled += list.length;
    return { active: this.active.size, pooled };
  }

  update(sim: Simulation, distance: number, time: number, stage = 0, reducedMotion = false): void {
    if (sim !== this.source) {
      for (const view of this.active.values()) this.release(view);
      this.active.clear();
      this.source = sim;
    }
    this.enemies.update(sim,distance,stage,time,reducedMotion);
    this.waypoints.update(stage,distance);
    this.finish.update(stage,distance,time);
    const location = LEVELS[stage].location;
    const underwater=location==="reef";
    this.bubbles.mesh.visible=underwater;
    if(underwater) this.bubbles.update(reducedMotion ? 0 : time,distance);
    this.snow.flakes.visible = location === "noel" && !reducedMotion;
    if (this.snow.flakes.visible) this.snow.update(time,distance);
    if (location !== "jungle" && location !== "lagoon" && !this.scenery.has(location)) {
      this.scenery.set(location, [landmarks(location,0),landmarks(location,1)]);
    }
    const flying = isFlightRide(LEVELS[stage].ride);
    const peaks=location==="peaks";
    const sideView=peaks && distance>0;
    this.streamSegments(sim,distance,sideView ? undefined : this.scenery.get(location),flying || peaks);
    for (const pool of this.ridge) pool.begin();
    this.path.begin();
    this.ravine.begin();
    this.cascades.begin();
    if(sideView) {
      // Parallax exposes more distant scenery behind the camera than the collision window.
      const length = CONFIG.track.segmentLength;
      const index = Math.floor(distance/length);
      for(let i=index-2;i<=index+3;i++) {
        const z=distance-i*length;
        this.ridge[i&1].add(matrix.makeTranslation(0,0,z));
        this.cascades.add(matrix.makeRotationY(Math.PI/2).setPosition(-7.9,0,z-12));
      }
    }
    for (const pool of this.ridge) pool.end();
    if(peaks) {
      for(const view of this.active.values()) {
        const z=view.group.position.z;
        const gap=view.segment?.kind==="gap" || (distance===0 && view.segment?.index===0);
        const surface=gap ? this.ravine : this.path;
        matrix.makeScale(sideView ? .43 : 1,1,1).setPosition(0,0,z);
        surface.add(matrix);
        if (!sideView) for(const sign of [-1,1]) {
          matrix.makeRotationY(-sign*Math.PI/2).setPosition(sign*7.9,0,z-12);
          this.cascades.add(matrix);
        }
      }
      if(this.prelude.group.visible) this.path.add(matrix.makeTranslation(0,0,this.prelude.group.position.z));
    }
    this.path.end();
    this.ravine.end();
    this.cascades.end();
    this.ramps.forEach((pad,i) => {
      const end = sim.track.ramps[i];
      pad.visible = !flying && !peaks && end !== undefined && end > distance - 8;
      if (pad.visible) pad.position.set(0, CONFIG.track.rampHeight/2-0.06, distance-end+CONFIG.track.rampLength/2);
    });

    for (const pool of Object.values(this.obstacles)) pool.begin();
    for (const pool of Object.values(this.gates)) pool.begin();
    for (const pool of Object.values(this.circuit)) pool.begin();
    this.reefFrames.begin();
    for(const pool of Object.values(this.reefGates)) pool.begin();
    this.rooftops.begin();
    this.cityFrames.begin();
    this.gateFrames.begin();
    let framedRow = -Infinity;
    this.drift.begin();
    this.bridges.begin();
    rotation.identity();
    for (const o of sim.track.obstacles) {
      if (o.broken || o.type === "enemy" || flying !== inFlight(o.d)) continue;
      if (flying) {
        // Remove gates immediately after clearance so they cannot mask the camera.
        if (o.d < distance - 1.15) continue;
        (underwater ? this.reefGates : this.gates)[o.type].add(matrix.makeTranslation(o.lane * LANE,0,distance-o.d));
        if (location === "skyline" && o.type !== "branch") this.rooftops.add(matrix);
        if (o.type === "branch" && o.d !== framedRow) {
          const frames = underwater ? this.reefFrames : location === "skyline" ? this.cityFrames : this.gateFrames;
          frames.add(matrix.makeTranslation(0,0,distance-o.d));
          framedRow = o.d;
        }
        continue;
      }
      // Retire only after the swept hitbox has cleared the player.
      const behind = peaks ? 0 : Math.max(0, distance - o.d - 1.15);
      const drift = LEVELS[stage].ride === "snowboard" && o.type === "log";
      matrix.makeTranslation(o.lane * LANE, (drift ? -0.05 : 0) - behind * 0.95, distance - o.d);
      const pool = location === "circuit" && o.type !== "branch" ? this.circuit[o.type]
        : drift ? this.drift : this.obstacles[o.type];
      pool.add(matrix);
    }
    for (const s of sim.track.segments) {
      if (flying || !s.hole) continue;
      for (const lane of s.hole.bridges) this.bridges.add(matrix.makeTranslation(lane * LANE, 0.03, distance - (s.hole.from + s.hole.to) / 2));
    }
    for (const pool of Object.values(this.obstacles)) pool.end();
    for (const pool of Object.values(this.gates)) pool.end();
    for (const pool of Object.values(this.circuit)) pool.end();
    this.reefFrames.end();
    for(const pool of Object.values(this.reefGates)) pool.end();
    this.rooftops.end();
    this.cityFrames.end();
    this.gateFrames.end();
    this.drift.end();
    this.bridges.end();

    this.coins.begin();
    this.orbs.begin();
    for (const p of sim.track.pickups) {
      if (p.taken || p.d - distance > 110 || flying !== inFlight(p.d)) continue;
      const coin = p.type === "coin";
      const spin = time * (coin ? 3.2 : 2.2) + p.d * 0.35;
      // Linger face-on, then flip through the thin edge quickly.
      const yaw = coin ? spin - 0.41 * Math.sin(2 * spin) : spin;
      rotation.setFromEuler(euler.set(coin ? -0.2 : 0, peaks ? yaw+Math.PI/2 : yaw, 0));
      const pulse = coin ? 1 : 1.05 + 0.1 * Math.sin(time * 6);
      position.set(p.lane * LANE, p.y + 0.07 * Math.sin(time * 3 + p.d), distance - p.d);
      matrix.compose(position, rotation, scale.setScalar(pulse));
      if (coin) this.coins.add(matrix, p.coinIndex);
      else this.orbs.add(matrix);
    }
    this.coins.end();
    this.orbs.end();
  }

  private streamSegments(sim: Simulation, distance: number, scenery: THREE.BufferGeometry[] | undefined, hideGround: boolean): void {
    const L = CONFIG.track.segmentLength;
    for (const [index, view] of this.active) {
      const gone = (index + 1) * L < distance - CONFIG.track.behind || index * L > distance + this.quality.segments * L;
      if (!gone) continue;
      this.active.delete(index);
      this.release(view);
    }
    for (const segment of sim.track.segments) {
      if (segment.start > distance + this.quality.segments * L) break;
      if ((segment.index + 1) * L < distance - CONFIG.track.behind) continue;
      let view = this.active.get(segment.index);
      if (!view) {
        view = this.acquire(`${segment.kind}:${segment.variant % VARIANTS[segment.kind]}`);
        view.segment = segment;
        this.active.set(segment.index, view);
      }
      view.dress(scenery?.[segment.index%2],hideGround);
      view.group.position.z = distance - segment.start;
      view.setFar(segment.start - distance > this.quality.lodDistance);
    }
    // The track starts at 0, but the menu camera looks back past it.
    this.prelude.dress(scenery?.[1],hideGround);
    this.prelude.group.visible = distance < L;
    this.prelude.group.position.z = distance + L;
  }

  private create(key: string): SegmentView {
    const view = new SegmentView(key, this.templates.get(key)!, this.library, this.materials, this.quality);
    this.root.add(view.group);
    return view;
  }
  private acquire(key: string): SegmentView {
    const view = this.free.get(key)?.pop() ?? this.create(key);
    view.group.visible = true;
    return view;
  }
  private release(view: SegmentView): void {
    view.group.visible = false;
    view.segment = null;
    const list = this.free.get(view.key);
    if (list) list.push(view);
    else this.free.set(view.key, [view]);
  }

  dispose(): void {
    this.bubbles.mesh.geometry.dispose();
    this.bubbles.mesh.material.dispose();
    this.snow.flakes.geometry.dispose();
    this.snow.flakes.material.dispose();
    this.enemies.dispose();
    this.waypoints.dispose();
    this.finish.dispose();
    this.coins.dispose();
    for (const meshes of this.scenery.values()) for (const g of meshes) g.dispose();
    for (const pad of this.ramps) pad.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); }
    });
    for (const t of this.templates.values()) {
      t.terrain.dispose();
      t.water.dispose();
      for (const s of t.sheets) s.geometry.dispose();
    }
    this.root.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
  }
}
