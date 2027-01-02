import { PerspectiveCamera, Vector3 } from "three";
import { expect, it } from "vitest";
import { Engine } from "../engine";
import { PEAKS } from "../core/levels";
import { CameraRig } from "./camera";

it.each([1280/800, 390/844, 844/390])("tracks Cloud Peaks from left to right at aspect %f", aspect => {
  const camera = new PerspectiveCamera(40,aspect,.15,500);
  const rig = new CameraRig();
  const engine = new Engine({seed:42});
  const project = (ahead:number, y=0) => new Vector3(0,y,-ahead).project(camera);
  function frame(metres:number, sideView=true) {
    engine.distance = PEAKS.start+metres;
    rig.update(camera,engine,"running",1/60,false,sideView);
    camera.updateMatrixWorld();
  }
  frame(-1,false);
  expect(camera.position.z).toBeGreaterThan(0);
  frame(0);
  const entry = project(0).x;
  expect(entry).toBeGreaterThan(-1);
  frame(52);
  const player = project(0);
  const lip = project(3.8);
  expect(player.x).toBeGreaterThan(entry);
  expect(player.x).toBeLessThan(-.35);
  expect(lip.x).toBeGreaterThan(player.x);
  expect(project(12.2).x).toBeLessThan(1);
  engine.y=2;
  frame(60);
  expect(project(-4.2).x).toBeLessThan(player.x);
  expect(project(0).y).toBeCloseTo(player.y);
  expect(project(0,engine.y).y).toBeGreaterThan(player.y);
  frame(2005);
  expect(project(0).x).toBeCloseTo(player.x);
  frame(-1,false);
  expect(camera.position.z).toBeGreaterThan(0);
});
