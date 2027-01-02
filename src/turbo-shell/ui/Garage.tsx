import { CARS } from "../core/cars";
import { useGame } from "../state/store";

export function Garage() {
  const selected = useGame(s=>s.car);
  const setCar = useGame(s=>s.setCar);
  return (
    <div className="tsg-garage" role="group" aria-label="Choose your car">
      {CARS.map(car=>(
        <button type="button" key={car.id} data-testid={"car-"+car.id}
          aria-pressed={car.id===selected} onClick={()=>setCar(car.id)}>
          <span><i style={{background:car.paint}}/>{car.name}</span>
          <small>{car.type}</small>
        </button>
      ))}
    </div>
  );
}
