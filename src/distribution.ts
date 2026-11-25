import type { Ground } from "./flightpath.ts";
import type { DayPlan } from "./schedule.ts";

export type Destination = "kitchen" | "village";
export type Route = readonly Ground[];

export type Sites = Readonly<{
  /** From the apron to the warehouse. */
  inbound: Route;
  /** From the warehouse to each site. */
  kitchens: readonly Route[];
  villages: readonly Route[];
}>;

export type Rules = Readonly<{
  truckTonnes: number;
  speedKmh: number;
  loadMinutes: number;
  headwayMinutes: number;
  warehouseMinutes: number;
  villagesHalted: Readonly<{ from: string; to: string }>;
}>;

/** One truckload. Times are in seconds after local midnight. */
export type Trip = Readonly<{
  tonnes: number;
  unloaded: number;
  leavesAirstrip: number;
  atWarehouse: number;
  leavesWarehouse: number;
  arrives: number;
  kind: Destination;
  inbound: Route;
  outbound: Route;
}>;

export const lengthOf = (route: Route): number =>
  route.slice(1).reduce((total, p, i) => {
    const previous = route[i] ?? p;
    return total + Math.hypot(p.x - previous.x, p.z - previous.z);
  }, 0);

/** The point a given distance along a route, stopping at its end. */
export const along = (route: Route, metres: number): Ground => {
  const [from, to, ...rest] = route;
  if (!from) throw new Error("A route needs at least one point");
  if (!to) return from;
  const step = Math.hypot(to.x - from.x, to.z - from.z);
  if (metres > step) return along([to, ...rest], metres - step);
  const t = step === 0 ? 0 : Math.max(metres, 0) / step;
  return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
};

/**
 * The truckloads that carry one day's flights onward. `unloadedAfter` is how
 * long after an arrival the cargo is on the ground.
 */
export const tripsFor = (
  plan: DayPlan,
  date: string,
  unloadedAfter: number,
  sites: Sites,
  rules: Rules,
): readonly Trip[] => {
  const halted = date >= rules.villagesHalted.from && date <= rules.villagesHalted.to;
  const trucks = Math.ceil(plan.tonnesPerFlight / rules.truckTonnes);
  const seconds = (route: Route) => lengthOf(route) / (rules.speedKmh / 3.6);
  return plan.starts.flatMap((start, flight) =>
    Array.from({ length: trucks }, (_, truck): Trip => {
      const number = flight * trucks + truck;
      const kind: Destination = !halted && number % 2 === 1 ? "village" : "kitchen";
      const routes = kind === "village" ? sites.villages : sites.kitchens;
      // Counts up through the sites of each kind in turn.
      const turn = halted ? number : Math.floor(number / 2);
      const outbound = routes[turn % routes.length];
      if (!outbound) throw new Error(`No ${kind} sites`);
      const unloaded = start + unloadedAfter;
      const leavesAirstrip = unloaded + (rules.loadMinutes + truck * rules.headwayMinutes) * 60;
      const atWarehouse = leavesAirstrip + seconds(sites.inbound);
      const leavesWarehouse = atWarehouse + rules.warehouseMinutes * 60;
      return {
        tonnes: plan.tonnesPerFlight / trucks,
        unloaded,
        leavesAirstrip,
        atWarehouse,
        leavesWarehouse,
        arrives: leavesWarehouse + seconds(outbound),
        kind,
        inbound: sites.inbound,
        outbound,
      };
    }),
  );
};

export type Truck = Ground & Readonly<{ tonnes: number }>;
export type FoodState = Readonly<{
  airstrip: number;
  road: number;
  warehouse: number;
  kitchen: number;
  village: number;
  trucks: readonly Truck[];
}>;

type Place = Exclude<keyof FoodState, "trucks">;
type Load = Readonly<{ place: Place; tonnes: number; truck?: Ground }>;

/** Where one truckload is at a time of day, once it is on the ground. */
const locate = (trip: Trip, time: number, speed: number): Load | undefined => {
  const { tonnes } = trip;
  const driving = (route: Route, since: number): Load => ({
    place: "road",
    tonnes,
    truck: along(route, (time - since) * speed),
  });
  if (time < trip.unloaded) return undefined;
  if (time < trip.leavesAirstrip) return { place: "airstrip", tonnes };
  if (time < trip.atWarehouse) return driving(trip.inbound, trip.leavesAirstrip);
  if (time < trip.leavesWarehouse) return { place: "warehouse", tonnes };
  if (time < trip.arrives) return driving(trip.outbound, trip.leavesWarehouse);
  return { place: trip.kind, tonnes };
};

/** Where every unloaded tonne is at a time of day. */
export const foodAt = (trips: readonly Trip[], time: number, speedKmh: number): FoodState => {
  const loads = trips.flatMap((trip) => locate(trip, time, speedKmh / 3.6) ?? []);
  const at = (place: Place) =>
    loads.filter((l) => l.place === place).reduce((total, l) => total + l.tonnes, 0);
  return {
    airstrip: at("airstrip"),
    road: at("road"),
    warehouse: at("warehouse"),
    kitchen: at("kitchen"),
    village: at("village"),
    trucks: loads.flatMap(({ truck, tonnes }) => (truck ? [{ ...truck, tonnes }] : [])),
  };
};

/** How many people a weight of dry food would feed for one day. */
export const personDays = (tonnes: number, rationKg: number): number =>
  Math.floor((tonnes * 1000) / rationKg);
