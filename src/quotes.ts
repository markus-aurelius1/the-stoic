import { hash, random } from "./seed.ts";
export type Quote = {
  id: string;
  text: string;
  author: string;
  source: number;
  mood?: string;
};
export type Mood = "begin" | "work" | "rest" | "done";

/**
 * One pass through every quote. `cycle` counts completed passes.
 * Rules: every quote appears exactly once per pass; the same author does not
 * return within a few quotes where the mix allows it, including across the
 * join with the previous pass; the opening of a pass never repeats the close
 * of the one before it.
 */
export function shuffle(
  quotes: Quote[],
  seed: string,
  cycle: number,
  most = 4,
) {
  // The widest author gap this mix can really support. Asking for more would
  // spend the variety early and leave a clump at the end.
  const count = new Map<string, number>();
  for (const q of quotes) count.set(q.author, (count.get(q.author) || 0) + 1);
  const gap = Math.max(
    1,
    Math.min(most, Math.floor(quotes.length / Math.max(...count.values())) - 1),
  );
  // Spread each author evenly through the pass, then jitter. A plain shuffle
  // would let the best represented author arrive in clumps.
  const spread = (c: number) => {
    const next = random(hash(seed + ":" + c)),
      by = new Map<string, Quote[]>(),
      placed: { q: Quote; at: number }[] = [];
    for (const q of [...quotes].sort((a, b) => (a.id < b.id ? -1 : 1)))
      by.set(q.author, [...(by.get(q.author) || []), q]);
    for (const list of by.values()) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      const start = next();
      list.forEach((q, i) =>
        placed.push({
          q,
          at: (i + start + (next() - 0.5) * 0.3) / list.length,
        }),
      );
    }
    return placed
      .sort((a, b) => a.at - b.at || (a.q.id < b.q.id ? -1 : 1))
      .map((p) => p.q);
  };
  const deal = (pool: Quote[], tail: Quote[]) => {
    const out: Quote[] = [],
      guard = tail.map((q) => q.id);
    while (pool.length) {
      const recent = [...tail, ...out].slice(-gap).map((q) => q.author);
      const early = out.length < guard.length;
      let i = pool.findIndex(
        (q) => !recent.includes(q.author) && !(early && guard.includes(q.id)),
      );
      if (i < 0) i = pool.findIndex((q) => !(early && guard.includes(q.id)));
      out.push(pool.splice(Math.max(0, i), 1)[0]);
    }
    return out;
  };
  // Passes are chained, but only the last few of the previous one matter, so
  // start from pass 0 and keep a cache in the caller for long histories.
  const keep = Math.min(20, Math.floor(quotes.length / 3));
  let deck = deal(spread(0), []);
  for (let c = 1; c <= cycle; c++) deck = deal(spread(c), deck.slice(-keep));
  return deck;
}

/** The quote at an absolute position. Positions only ever go up. */
export function createEngine(quotes: Quote[], seed: string) {
  const cache = new Map<number, Quote[]>();
  return (position: number) => {
    const n = quotes.length,
      cycle = Math.floor(position / n);
    if (!cache.has(cycle)) {
      cache.clear();
      cache.set(cycle, shuffle(quotes, seed, cycle));
    }
    return cache.get(cycle)![position % n];
  };
}

/** Which mood fits what the timer is doing. */
export const moodFor = ({
  running,
  paused,
  kind,
}: {
  running: boolean;
  paused: boolean;
  kind: string;
}): Mood => (kind === "Break" || paused ? "rest" : running ? "work" : "begin");

/** How far a running session has moved on by itself. `every` is in minutes. */
export const steps = (elapsedMs: number, every: number) =>
  every > 0 ? Math.floor(elapsedMs / (every * 60000)) : 0;
