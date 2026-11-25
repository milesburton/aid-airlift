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
