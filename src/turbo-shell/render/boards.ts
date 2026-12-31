import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

interface Profile {
  length: number;
  width(t: number): number;
  rise(t: number): number;
  color(t: number, side: number): string;
}

// Sample both the sidecut and rocker along the board, including the rounded ends.
function shape(profile: Profile) {
  const geometry = new T.BoxGeometry(2,0.072,2,20,1,56);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count*3);
  const color = new T.Color();
  for (let i=0; i<points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    points.setXYZ(i, x*profile.width(z), 0.063+y+profile.rise(z), z*profile.length/2);
    color.set(y<0 ? "#101830" : profile.color(z,x)).toArray(colors,i*3);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute("color",new T.BufferAttribute(colors,3));
  const board = new T.Group();
  board.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:0.33})));
  return board;
}

export function snowboard() {
  const board = shape({
    length:2.48,
    width: t => (0.39+0.07*t*t)*Math.sqrt(1-0.99*Math.max(0,(Math.abs(t)-0.82)/0.18)**2),
    rise: t => 0.21*Math.max(0,(Math.abs(t)-0.69)/0.31)**2,
    color: (t,x) => {
      const chevron = Math.abs(t) - Math.abs(x)*0.21;
      if (Math.abs(x)>0.9 || chevron>0.79) return "#ff5724";
      if (chevron>0.63) return "#fff5ee";
      return chevron>0.46 ? "#1ce4fb" : "#262565";
    },
  });
  board.name = "snowboard";
  const boot = new T.MeshStandardMaterial({color:"#27283c"});
  const strap = new T.MeshStandardMaterial({color:"#ff6e24"});
  for (const sign of [-1,1]) {
    const binding = new T.Group();
    binding.rotation.y = -1.02 + sign*0.18;
    binding.position.set(sign*0.138,0.119,sign*0.222);
    const base = new T.Mesh(new RoundedBoxGeometry(0.316,0.055,0.47,2),boot);
    const heel = new T.Mesh(new RoundedBoxGeometry(0.31,0.21,0.062,2),boot);
    heel.position.set(0,0.1,-0.2);
    const hoop = new T.Mesh(new T.TorusGeometry(0.147,0.037,6,18,Math.PI),strap);
    hoop.position.set(0,0.022,0.08);
    binding.add(base,heel,hoop);
    board.add(binding);
  }
  return board;
}
