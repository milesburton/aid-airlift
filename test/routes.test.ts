import { describe, expect, it } from "vitest";
import { buildNetwork, nearest, pathTo, routesFrom, spread } from "../src/routes.ts";

const p = (x: number, z: number) => ({ x, z });
// A square with a long way round, a short cut, and one stray road.
const network = buildNetwork([
  [p(0, 0), p(10, 0), p(10, 10)],
  [p(0, 0), p(0, 30), p(10, 30), p(10, 10)],
  [p(500, 500), p(501, 500)],
]);

describe("road routes", () => {
  it("snaps only to the connected part of the network", () => {
    expect(network.points[nearest(network, p(500, 500))]).toEqual(p(10, 30));
    expect(() => nearest(buildNetwork([]), p(0, 0))).toThrow("empty");
  });

  it("takes the shortest way", () => {
    const tree = routesFrom(network, nearest(network, p(0, 0)));
    expect(pathTo(network, tree, nearest(network, p(10, 10)))).toEqual([
      p(0, 0),
      p(10, 0),
      p(10, 10),
    ]);
    expect(pathTo(network, tree, nearest(network, p(10, 30)))).toHaveLength(4);
  });

  it("spreads picks apart and never asks for more than there are", () => {
    const candidates = [p(1, 0), p(2, 0), p(100, 0)];
    expect(spread(candidates, 2, p(0, 0))).toEqual([p(100, 0), p(2, 0)]);
    expect(spread(candidates, 9, p(0, 0))).toHaveLength(3);
  });
});
