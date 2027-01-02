export const CARS = [
  {id:"blaze", name:"Blaze", type:"Roadster", paint:"#ff2718"},
  {id:"volt", name:"Volt", type:"Formula", paint:"#1269fa"},
  {id:"baja", name:"Baja", type:"Buggy", paint:"#ffbd07"},
] as const;

export type CarId = typeof CARS[number]["id"];
export function carById(id:unknown) {
  return CARS.find(car=>car.id===id) ?? CARS[0];
}
