import type { Sites } from "./distribution.ts";
import type { Ground } from "./flightpath.ts";
import { buildNetwork, nearest, pathTo, routesFrom, spread } from "./routes.ts";

export type SiteRules = Readonly<{
  kitchens: number;
  kitchenRadiusMetres: number;
  villages: number;
}>;

/** Illustrative warehouse, kitchen and village sites joined by road. */
export const placeSites = (
  roads: readonly (readonly Ground[])[],
  apron: Ground,
  town: Ground,
  villages: readonly Ground[],
  rules: SiteRules,
): Sites => {
  const network = buildNetwork(roads);
  const warehouse = nearest(network, town);
  const fromWarehouse = routesFrom(network, warehouse);
  const centre = network.points[warehouse] as Ground;
  const start = nearest(network, apron);
  const nearby = network.main
    .map((id) => ({ ...(network.points[id] as Ground), id }))
    .filter((p) => Math.hypot(p.x - town.x, p.z - town.z) <= rules.kitchenRadiusMetres);
  return {
    inbound: [apron, ...pathTo(network, routesFrom(network, start), warehouse), town],
    kitchens: spread(nearby, rules.kitchens, centre).map((k) => [
      town,
      ...pathTo(network, fromWarehouse, k.id),
    ]),
    villages: spread(villages, rules.villages, centre).map((v) => [
      town,
      ...pathTo(network, fromWarehouse, nearest(network, v)),
      v,
    ]),
  };
};

/**
 * The road into town from the south-east, the direction of Mogadishu: from the
 * edge of the map to the town point.
 */
export const roadFromSouthEast = (
  roads: readonly (readonly Ground[])[],
  town: Ground,
): readonly Ground[] => {
  const network = buildNetwork(roads);
  // Furthest towards the bearing of Mogadishu: mostly east, partly south.
  const reach = (id: number) => {
    const p = network.points[id] as Ground;
    return (p.x - town.x) * 0.82 + (p.z - town.z) * 0.57;
  };
  const edge = network.main.reduce((best, id) => (reach(id) > reach(best) ? id : best));
  const start = nearest(network, town);
  return [...pathTo(network, routesFrom(network, start), edge)].reverse();
};

/** Shortest ways by road between named places, ending exactly on them. */
export const roadRoutes = (
  roads: readonly (readonly Ground[])[],
  places: Readonly<Record<string, Ground>>,
): ((from: string, to: string) => readonly Ground[]) => {
  const network = buildNetwork(roads);
  const found = new Map<string, readonly Ground[]>();
  return (from, to) => {
    const key = `${from}>${to}`;
    const cached = found.get(key);
    if (cached) return cached;
    const a = places[from];
    const b = places[to];
    if (!a || !b) throw new Error(`Unknown place ${from} or ${to}`);
    const tree = routesFrom(network, nearest(network, a));
    const route = [a, ...pathTo(network, tree, nearest(network, b)), b];
    found.set(key, route);
    return route;
  };
};
