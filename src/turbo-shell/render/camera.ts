import * as THREE from "three";
import type { Engine } from "../engine";
import type { GameEvent } from "../core/types";
import type { Phase } from "../state/store";

const damp = THREE.MathUtils.damp;

export class CameraRig {
  private readonly target = new THREE.Vector3(0, 1.2, -6);
  private readonly wantPosition = new THREE.Vector3();
  private readonly wantTarget = new THREE.Vector3();
  private fov = 50;
  private shake = 0;
  private snapped = false;

  handle(e: GameEvent): void {
    if (e.type === "break") this.shake = Math.max(this.shake, 0.55);
    else if (e.type === "death") this.shake = 1;
    else if (e.type === "turboStart") this.shake = Math.max(this.shake, 0.35);
  }

  update(camera: THREE.PerspectiveCamera, engine: Engine, phase: Phase, dt: number, reducedMotion: boolean): void {
    const { sim } = engine;
    const portrait = camera.aspect < 0.85;
    let fov: number, stiffness: number;

    if (phase === "menu") {
      // The turtle faces the player; the menu card takes the left (landscape) or bottom (portrait).
      const sway = reducedMotion ? 0 : Math.sin(engine.time * 0.35) * 0.22;
      if (portrait) {
        this.wantPosition.set(0.35 + sway, 1.5, 6.7);
        this.wantTarget.set(0, 0.5, 0);
        fov = 46;
      } else {
        const shift = THREE.MathUtils.clamp((camera.aspect - 1) * 0.95, 0.15, 0.92);
        this.wantPosition.set(-0.75 + sway, 1.3, 4.1);
        this.wantTarget.set(-shift, 0.98, 0);
        fov = 38;
      }
      stiffness = 4;
    } else {
      const boost = sim.turboBlend, pace = (sim.speed - 11) / 25;
      const dead = sim.dead;
      // Portrait screens are narrow: sit higher and further back so all lanes stay in view.
      const back = (portrait ? 7.2 : 5.9) - boost * 0.7 - (dead ? 0.5 : 0);
      const up = (portrait ? 4.7 : 3.55) - boost * 0.35 - (dead ? 1.7 : 0);
      this.wantPosition.set(engine.x * 0.72, up + engine.y * 0.22, back);
      this.wantTarget.set(engine.x * 0.6, dead ? 0.95 : 1.05 + engine.y * 0.2, dead ? 0.6 : portrait ? -6.5 : -7);
      fov = (portrait ? 64 : 56) + (reducedMotion ? 0 : pace * 7 + boost * 11);
      stiffness = dead ? 3 : 9;
    }
    if (!this.snapped) {
      camera.position.copy(this.wantPosition);
      this.target.copy(this.wantTarget);
      this.fov = fov;
      this.snapped = true;
    }
    const p = camera.position, w = this.wantPosition, t = this.wantTarget;
    p.set(damp(p.x, w.x, stiffness, dt), damp(p.y, w.y, stiffness * 0.7, dt), damp(p.z, w.z, stiffness * 0.6, dt));
    this.target.set(damp(this.target.x, t.x, stiffness, dt), damp(this.target.y, t.y, stiffness * 0.7, dt), damp(this.target.z, t.z, stiffness * 0.6, dt));
    this.fov = damp(this.fov, fov, 5, dt);

    camera.lookAt(this.target);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.shake > 0 && !reducedMotion) {
      const s = this.shake * this.shake * 0.05, k = engine.time * 60;
      camera.rotateX(Math.sin(k * 0.9) * s);
      camera.rotateZ(Math.sin(k * 1.13 + 2) * s);
    }
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov;
      camera.updateProjectionMatrix();
    }
  }
}
