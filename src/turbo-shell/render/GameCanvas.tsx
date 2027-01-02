"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { LEVELS, levelAt } from "../core/levels";
import type { Engine } from "../engine";
import { useGame } from "../state/store";
import { ASSET_URLS, buildLibrary, decodeInlineBuffers, disposeLibrary } from "./assets";
import { CameraRig } from "./camera";
import { dressed } from "./characters";
import { Effects } from "./fx";
import { createMaterials, createSky, PALETTE, shared, SUN } from "./materials";
import { PerfMonitor } from "./perf";
import { QUALITY, type Quality } from "./quality";
import { TurtleRig } from "./turtle";
import { WorldView } from "./world";

// Second argument: no Draco (its decoder would come from a CDN). Third: bundled meshopt decoder.
const useModel = (url: string) => useGLTF(url, false, true, decodeInlineBuffers);
export const preloadModels = () => Object.values(ASSET_URLS).forEach((url) => useGLTF.preload(url, false, true, decodeInlineBuffers));

export interface RenderStats {
  fps: number;
  p50: number;
  p95: number;
  cpu: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  segments: { active: number; pooled: number };
  dpr: number;
}
export interface RenderProbe {
  read(): RenderStats;
  /** Submitted triangles by mesh name, largest first (before culling and the shadow pass). */
  breakdown(): [string, number][];
  capture(): HTMLCanvasElement;
}

/** The imperative scene graph: built once per quality preset, advanced once per frame. */
class Stage {
  readonly root = new THREE.Group();
  readonly turtle: TurtleRig;
  readonly world: WorldView;
  readonly fx: Effects;
  readonly camera = new CameraRig();
  private readonly library;
  private readonly materials = createMaterials();
  private readonly fog = new THREE.FogExp2(PALETTE.fog,0.0105);
  private readonly sky = createSky();
  private readonly tones = LEVELS.map(l => ({ sky: new THREE.Color(l.sky), sun: new THREE.Color(l.sun) }));
  private readonly sun = new THREE.DirectionalLight("#fff1d2", 3.1);

  constructor(turtle: THREE.Object3D, classic: THREE.Object3D, jungle: THREE.Object3D, readonly quality: Quality) {
    this.library = buildLibrary(jungle);
    this.world = new WorldView(this.library, this.materials, quality);
    this.turtle = new TurtleRig(turtle, { shadows: quality.shadows, classic });
    const chips = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8 });
    this.fx = new Effects(quality.particles, chips);

    const { sun } = this;
    sun.position.copy(SUN).multiplyScalar(60).add(new THREE.Vector3(0, 0, -18));
    sun.target.position.set(0, 0, -18);
    if (quality.shadows) {
      sun.castShadow = true;
      sun.shadow.mapSize.setScalar(quality.shadowSize);
      const c = sun.shadow.camera;
      c.left = -20; c.right = 20; c.top = 26; c.bottom = -24; c.near = 5; c.far = 110;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.025;
    }
    // Soft light from behind the camera, so the side of the turtle we look at is never a silhouette.
    const fill = new THREE.DirectionalLight("#cfeeff", 0.85);
    fill.position.set(-3, 5, 9);
    const hemi = new THREE.HemisphereLight("#cdf3ff", "#5d7a35", 1.15);
    this.root.add(this.sky, sun, sun.target, fill, hemi, this.world.root, this.turtle.root, this.fx.root);
  }

  /** Sets scene-wide lighting and compiles every shader up front. Returns the undo. */
  install(scene: THREE.Scene, camera: THREE.Camera, gl: THREE.WebGLRenderer): () => void {
    const skyScene = new THREE.Scene();
    const sky = createSky();
    skyScene.add(sky);
    const pmrem = new THREE.PMREMGenerator(gl);
    const environment = pmrem.fromScene(skyScene, 0.03, 1, 1000);
    pmrem.dispose();
    sky.geometry.dispose();
    sky.material.dispose();

    scene.environment = environment.texture;
    scene.environmentIntensity = 0.42;
    scene.fog = this.fog;
    // Hidden pooled views and effects must compile too, or they hitch on first use.
    const hidden: THREE.Object3D[] = [];
    this.root.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    gl.compile(scene, camera);
    for (const o of hidden) o.visible = false;
    return () => {
      scene.environment = null;
      scene.fog = null;
      environment.dispose();
    };
  }

  update(engine: Engine, camera: THREE.PerspectiveCamera, dt: number, pixelRatio: number): void {
    const { phase, settings, editingOutfit } = useGame.getState();
    const { sim } = engine;
    const paused = phase === "paused" || phase === "cleared";
    const step = paused ? 0 : Math.min(dt, 0.1);
    shared.uTime.value = engine.time;
    // Curvature: always over the horizon, gently side to side.
    const drift = settings.reducedMotion || phase === "menu" ? 0 : Math.sin(engine.distance * 0.0042) * 0.00055 + Math.sin(engine.distance * 0.0013) * 0.0004;
    shared.uBend.value.set(THREE.MathUtils.damp(shared.uBend.value.x, drift, 1.5, step), -0.00055);

    // Keep the completed course and its finish gate until the player continues.
    const stage = phase === "menu" ? useGame.getState().preview : levelAt(phase === "cleared" ? sim.prevD : sim.d);
    const sideView = phase !== "menu" && LEVELS[stage].location === "peaks";
    if (sideView) shared.uBend.value.set(0,0);
    shared.uStage.value = stage;
    const colors = this.tones[stage];
    const weight = phase === "cleared" ? 1 : 1 - Math.exp(-step*2);
    const underwater=LEVELS[stage].location==="reef";
    this.fog.color.copy(underwater ? colors.sky : PALETTE.fog);
    this.fog.density=underwater ? .023 : sideView ? .022 : .0105;
    this.sun.color.lerp(colors.sun,weight);
    this.sky.material.uniforms.mid.value.lerp(colors.sky,weight);
    this.sky.material.uniforms.haze.value.lerp(colors.sky,weight);
    this.world.update(sim, engine.distance, engine.time, stage, settings.reducedMotion);
    this.turtle.root.position.set(engine.x, engine.y, 0);
    this.turtle.root.visible = !(sim.dead && sim.cause !== "obstacle");
    const mood = phase === "menu" ? (editingOutfit ? "wardrobe" : "menu") : sim.dead ? "dead" : "run";
    if (phase !== "paused") this.turtle.update(mood, sim, step, engine.time, stage, settings.reducedMotion, useGame.getState().car);
    this.fx.update(sim, phase === "running", engine.x, engine.y, engine.travelled, step, pixelRatio, settings.reducedMotion);
    this.camera.update(camera, engine, phase, step, settings.reducedMotion, sideView);
    this.sky.position.copy(camera.position);
    shared.uSunView.value.copy(SUN).transformDirection(camera.matrixWorldInverse);
  }

  dispose(): void {
    this.world.dispose();
    this.turtle.dispose();
    this.fx.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.sun.shadow.map?.dispose();
    for (const m of Object.values(this.materials)) m.dispose();
    disposeLibrary(this.library);
  }
}

function Scene({ engine, quality, onProbe }: { engine: Engine; quality: Quality; onProbe: (probe: RenderProbe | null) => void }) {
  const turtle = useModel(ASSET_URLS.turtle);
  const classic = useModel(ASSET_URLS.classic);
  const jungle = useModel(ASSET_URLS.jungle);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const setDpr = useThree((s) => s.setDpr);
  const stage = useMemo(() => new Stage(turtle.scene, classic.scene, jungle.scene, quality), [turtle, classic, jungle, quality]);
  const perf = useMemo(() => new PerfMonitor(), []);
  const character = useGame((s) => s.character);
  const wardrobe = useGame(s=>s.wardrobe);
  const resolution = useGame((s) => s.settings.resolution);

  const applyDpr = useRef(() => {});
  useEffect(() => {
    applyDpr.current = () => setDpr(Math.min(window.devicePixelRatio || 1, quality.maxDpr) * resolution * perf.scale);
    applyDpr.current();
  }, [setDpr, quality, resolution, perf]);

  useEffect(() => {
    stage.world.update(engine.sim, engine.distance, 0);
    const uninstall = stage.install(scene, camera, gl);
    useGame.getState().setReady();
    return () => {
      uninstall();
      stage.dispose();
    };
  }, [stage, gl, scene, camera, engine]);

  useEffect(() => stage.turtle.wear(dressed(character,wardrobe)), [stage, character, wardrobe]);

  useEffect(
    () =>
      engine.subscribe((events, sim) => {
        for (const e of events) {
          if (e.type === "break" && e.detail === "enemy") {
            if (useGame.getState().settings.reducedMotion) continue;
            stage.world.enemies.knockAway(sim, e);
          }
          stage.fx.handle(e, engine.distance, sim);
          stage.camera.handle(e);
          if (e.type === "land") stage.turtle.land(0.9);
        }
      }),
    [engine, stage],
  );

  // A fresh run must not inherit the previous crash pose.
  useEffect(
    () =>
      useGame.subscribe((now, before) => {
        if (now.phase === "running" && before.phase === "over") stage.turtle.reset();
      }),
    [stage],
  );

  useEffect(() => {
    onProbe({
      read: () => ({
        ...perf.stats(),
        cpu: perf.cpu,
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
        segments: stage.world.stats,
        dpr: gl.getPixelRatio(),
      }),
      breakdown: () => {
        const totals = new Map<string, number>();
        scene.traverseVisible((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const g = o.geometry as THREE.BufferGeometry;
          const triangles = ((g.index?.count ?? g.getAttribute("position").count) / 3) * (o instanceof THREE.InstancedMesh ? o.count : 1);
          const name = o.name || (o.material as THREE.Material).name;
          totals.set(name, (totals.get(name) ?? 0) + triangles);
        });
        return [...totals].sort((a, b) => b[1] - a[1]);
      },
      // Drawing and reading in the same task avoids needing preserveDrawingBuffer.
      capture: () => {
        gl.render(scene, camera);
        return gl.domElement;
      },
    });
    return () => onProbe(null);
  }, [gl, scene, camera, stage, perf, onProbe]);

  useFrame((state, delta) => {
    perf.sample(delta);
    const { settings, phase } = useGame.getState();
    if (settings.adaptive && phase === "running" && perf.adapt(delta)) applyDpr.current();
    perf.measure(() => {
      engine.frame(delta);
      stage.update(engine, state.camera as THREE.PerspectiveCamera, delta, state.gl.getPixelRatio());
    });
  });

  return <primitive object={stage.root} />;
}

export default function GameCanvas({ engine, onProbe }: { engine: Engine; onProbe: (probe: RenderProbe | null) => void }) {
  const name = useGame((s) => s.settings.quality);
  const quality = QUALITY[name];
  return (
    <Canvas
      // Antialiasing and shadow maps are fixed at context creation, so a preset change remounts the canvas.
      key={name}
      shadows={quality.shadows ? "soft" : false}
      dpr={1}
      gl={{ antialias: quality.antialias, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 40, near: 0.15, far: 500, position: [0, 1.4, 5] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.02;
        // The GPU can be taken away (driver reset, too many tabs). three.js restores itself; the run must wait.
        gl.domElement.addEventListener("webglcontextlost", () => engine.pause());
      }}
      style={{ position: "absolute", inset: 0, touchAction: "none" }}
    >
      <Scene engine={engine} quality={quality} onProbe={onProbe} />
    </Canvas>
  );
}
