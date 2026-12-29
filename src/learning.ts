import { add, day, midnight, type Data } from "./model.ts";
import { age, gap, type Knowledge } from "./revision.ts";

export function breakdown(list: Knowledge[], field: "subject" | "project") {
  const groups = new Map<string, Knowledge[]>();
  for (const k of list) {
    const id = k[field],
      items = groups.get(id) ?? [];
    items.push(k);
    groups.set(id, items);
  }
  return Array.from(groups, ([id, items]) => ({ id, items }));
}
export function recency(list: Knowledge[], today: string) {
  const groups = [0, 0, 0, 0, 0];
  for (const k of list) {
    const days = age(k, today);
    groups[
      days < 1 ? 0 : days <= 7 ? 1 : days <= 30 ? 2 : days <= 90 ? 3 : 4
    ]++;
  }
  return groups;
}
export function outlook(list: Knowledge[], today: string, horizon: number) {
  const days = Array.from({ length: horizon }, (_, i) => ({
    date: add(today, i + 1),
    items: [] as Knowledge[],
    ms: 0,
    known: 0,
  }));
  for (const k of list) {
    if (!k.active || !k.next || k.planned) continue;
    const bucket = days[gap(today, k.next) - 1];
    if (bucket) {
      bucket.items.push(k);
      bucket.ms += k.estimate;
      if (k.estimate) bucket.known++;
    }
  }
  return days;
}
// Partition actual occupied seconds. A paused timer contributes only its stored parts.
export function activity(d: Data, list: Knowledge[], from: string, to: string) {
  const start = midnight(from),
    end = midnight(add(to, 1)),
    span = gap(from, to) + 1;
  const n = Math.min(31, span);
  const series = Array.from({ length: n }, (_, i) => {
    const a = add(from, Math.floor((i * span) / n)),
      b = add(from, Math.floor(((i + 1) * span) / n));
    return {
      from: a,
      to: add(b, -1),
      start: midnight(a),
      end: midnight(b),
      learn: 0,
      review: 0,
      newTopics: 0,
      returning: new Set<string>(),
      subjects: new Set<string>(),
    };
  });
  const entries = new Map(d.entries.map((e) => [e.id, e]));
  const bands = [1, 3, 7, 15, 30, 60, 90, Infinity].map((max) => ({
    max,
    actual: 0,
    expected: 0,
  }));
  let learned = 0,
    revised = 0,
    studied = 0,
    late = 0,
    early = 0,
    onTime = 0,
    created = 0;
  const subjects = new Set<string>(),
    revisited = new Set<string>();
  for (const k of list) {
    let seen = false;
    for (const v of k.history) {
      if (v.start >= end || v.end <= start) continue;
      if (v.revision && v.end <= end) {
        bands.find((x) => x.max >= v.gap)!.actual++;
        if (v.intended) {
          bands.find((x) => x.max >= v.intended)!.expected++;
          if (v.gap === v.intended) onTime++;
          else if (v.gap < v.intended) early++;
          else late++;
        }
      }
      for (const id of v.ids) {
        const e = entries.get(id)!;
        let a = Math.max(e.start, start),
          b = Math.min(e.end, end);
        if (a >= b) continue;
        if (!seen) {
          studied++;
          seen = true;
          if (k.subject) subjects.add(k.subject);
        }
        let i = Math.ceil(((gap(from, day(a)) + 1) * n) / span) - 1;
        while (a < b) {
          const bucket = series[i++],
            stop = Math.min(b, bucket.end),
            ms = stop - a;
          if (v.revision) {
            bucket.review += ms;
            revised += ms;
          } else {
            bucket.learn += ms;
            learned += ms;
          }
          if (k.subject) bucket.subjects.add(k.subject);
          if (a === k.first) {
            bucket.newTopics++;
            created++;
          }
          if (v.start > k.first) {
            bucket.returning.add(k.id);
            revisited.add(k.id);
          }
          a = stop;
        }
      }
    }
  }
  return {
    learned,
    revised,
    studied,
    created,
    subjects: subjects.size,
    revisited: revisited.size,
    series,
    bands,
    late,
    early,
    onTime,
  };
}
