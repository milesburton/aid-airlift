import type { Ground } from "./flightpath.ts";

export type Network = Readonly<{
  points: readonly Ground[];
  links: readonly (readonly number[])[];
  /** Points in the largest connected part, the only ones routes can use. */
  main: readonly number[];
}>;

const distance = (a: Ground, b: Ground) => Math.hypot(a.x - b.x, a.z - b.z);

const largestPart = (links: readonly (readonly number[])[]): readonly number[] => {
  const seen = new Set<number>();
  let best: number[] = [];
  links.forEach((_, start) => {
    if (seen.has(start)) return;
    seen.add(start);
    const part = [start];
    for (let i = 0; i < part.length; i++) {
      for (const next of links[part[i] ?? 0] ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          part.push(next);
        }
      }
    }
    if (part.length > best.length) best = part;
  });
  return best;
};

/** Joins road lines that share a point into one network. */
export const buildNetwork = (roads: readonly (readonly Ground[])[]): Network => {
  const ids = new Map<string, number>();
  const points: Ground[] = [];
  const links: number[][] = [];
  const idOf = (p: Ground) => {
    const key = `${p.x},${p.z}`;
    const found = ids.get(key);
    if (found !== undefined) return found;
    ids.set(key, points.length);
    links.push([]);
    return points.push(p) - 1;
  };
  for (const road of roads) {
    const along = road.map(idOf);
    along.slice(1).forEach((b, i) => {
      const a = along[i] ?? b;
      links[a]?.push(b);
      links[b]?.push(a);
    });
  }
  return { points, links, main: largestPart(links) };
};

export const nearest = (network: Network, to: Ground): number => {
  const gap = (id: number) => distance(network.points[id] ?? to, to);
  const [first, ...rest] = network.main;
  if (first === undefined) throw new Error("The road network is empty");
  return rest.reduce((best, id) => (gap(id) < gap(best) ? id : best), first);
};

/** Shortest-route tree from one point: for each point, the one before it. */
export const routesFrom = (network: Network, source: number): ReadonlyMap<number, number> => {
  const cost = new Map([[source, 0]]);
  const previous = new Map<number, number>();
  // A binary heap of [cost, point], local to this search.
  const heap: [number, number][] = [[0, source]];
  const swap = (i: number, j: number) => {
    const a = heap[i] as [number, number];
    heap[i] = heap[j] as [number, number];
    heap[j] = a;
  };
  const key = (i: number) => heap[i]?.[0] ?? Number.POSITIVE_INFINITY;
  const push = (item: [number, number]) => {
    for (let i = heap.push(item) - 1; i > 0 && key(i) < key((i - 1) >> 1); i = (i - 1) >> 1) {
      swap(i, (i - 1) >> 1);
    }
  };
  const pop = () => {
    swap(0, heap.length - 1);
    const top = heap.pop();
    for (let i = 0; ; ) {
      const child = key(2 * i + 2) < key(2 * i + 1) ? 2 * i + 2 : 2 * i + 1;
      if (key(child) >= key(i)) return top;
      swap(i, child);
      i = child;
    }
  };
  while (heap.length > 0) {
    const [reached, at] = pop() as [number, number];
    if (reached > (cost.get(at) ?? 0)) continue;
    for (const next of network.links[at] ?? []) {
      const through =
        reached + distance(network.points[at] as Ground, network.points[next] as Ground);
      if (through < (cost.get(next) ?? Number.POSITIVE_INFINITY)) {
        cost.set(next, through);
        previous.set(next, at);
        push([through, next]);
      }
    }
  }
  return previous;
};

export const pathTo = (
  network: Network,
  previous: ReadonlyMap<number, number>,
  target: number,
): readonly Ground[] => {
  const ids = [target];
  for (let at = previous.get(target); at !== undefined; at = previous.get(at)) ids.push(at);
  return ids.reverse().map((id) => network.points[id] as Ground);
};

/** Picks points that are as far from each other as possible, deterministically. */
export const spread = <T extends Ground>(
  candidates: readonly T[],
  count: number,
  from: Ground,
): readonly T[] => {
  const pick = (chosen: readonly T[]): readonly T[] => {
    if (chosen.length >= Math.min(count, candidates.length)) return chosen;
    const clearance = (c: T) => Math.min(...[from, ...chosen].map((p) => distance(p, c)));
    const [next] = candidates
      .filter((c) => !chosen.includes(c))
      .map((c) => [clearance(c), c] as const)
      .sort((a, b) => b[0] - a[0]);
    return next ? pick([...chosen, next[1]]) : chosen;
  };
  return pick([]);
};
