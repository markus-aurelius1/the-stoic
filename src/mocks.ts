import {
  add,
  clip,
  day,
  focus,
  HOUR,
  midnight,
  mockSchema,
  uniqueSubjects,
  type Data,
} from "./model.ts";
import { gap, sum } from "./writing.ts";

export type Mock = Data["mocks"][number];
export type Paper = Mock["paper"];
export const papers = ["GS", "CSAT"] as const,
  types = ["FLT/PYQ", "Sectional"] as const;
export const size = (p: Paper) => (p === "GS" ? 100 : 80);
export const presets = {
  GS: [
    "Polity",
    "Economy",
    "Environment",
    "Geography",
    "Science & Technology",
    "Current Affairs",
    "AMAC",
    "Modern History",
  ],
  CSAT: ["Comprehension", "Reasoning", "Quantitative aptitude"],
};
export const cutoffs = [88.22, 75.41, 87.98, 92.66];
export const cutoffLabel = "General cut-offs, 2022–2025: 75.41 to 92.66";
export const fixed = (n: number) => n.toFixed(2);
export const signed = (n: number) => (n > 0 ? "+" : "") + fixed(n);
export const pct = (n: number | null) =>
  n === null ? "—" : +(100 * n).toFixed(2) + "%";
const key = (names: string[]) =>
  JSON.stringify(
    uniqueSubjects(names)
      .map((x) => x.toLowerCase())
      .sort(),
  );
export function suggestions(
  mocks: Mock[],
  paper: Paper,
  type: Mock["type"],
  subjects: string[],
) {
  const same = mocks.filter((m) => m.paper === paper);
  const list = same.filter((m) => m.type === type);
  const last = list.at(-1)?.name || "";
  const name = /\d+$/.test(last)
    ? last.replace(/\d+$/, (n) =>
        String(BigInt(n) + 1n).padStart(n.length, "0"),
      )
    : "";
  const total =
    type === "FLT/PYQ"
      ? size(paper)
      : list.findLast((m) => key(subjects) === key(m.subjects))?.total;
  return {
    name,
    total: String(total ?? ""),
    names: [...new Set(mocks.map((m) => m.name).reverse())],
    chips: uniqueSubjects([
      ...presets[paper],
      ...same.flatMap((m) => m.subjects),
      ...subjects,
    ]),
  };
}
export function revise(
  mocks: Mock[],
  today: string,
  previous: Mock | undefined,
  next?: Mock,
) {
  const index = previous
    ? mocks.findIndex((m) => m.id === previous.id)
    : mocks.length;
  if (
    previous &&
    (index < 0 || JSON.stringify(mocks[index]) !== JSON.stringify(previous))
  )
    throw Error("This mock has changed. Reopen it.");
  const copy = mocks.slice();
  if (next) {
    if (next.date > today || day(midnight(next.date)) !== next.date)
      throw Error("Choose today or earlier.");
    copy[index] = mockSchema.parse(next);
  } else if (previous) copy.splice(index, 1);
  return copy;
}
type Counts = Pick<Mock, "total" | "attempted" | "correct">;
export function result({ total, attempted, correct }: Counts, paper: Paper) {
  const q = 200 / size(paper),
    incorrect = attempted - correct,
    blank = total - attempted;
  const marks = (q * (3 * correct - incorrect)) / 3,
    max = q * total,
    score = marks / max;
  return {
    marks,
    max,
    score,
    scaled: score * 200,
    accuracy: attempted ? correct / attempted : null,
    x: attempted / total,
    incorrect,
    blank,
    q,
    penalty: (q * incorrect) / 3,
    skip: q / 3,
    fix: (4 * q) / 3,
  };
}
export function calculate(
  paper: Paper,
  total: string,
  attempted: string,
  source: "correct" | "incorrect",
  entered: string,
) {
  const integer = (s: string) => /^\d+$/.test(s) && Number.isSafeInteger(+s);
  const other =
    integer(attempted) && integer(entered) ? String(+attempted - +entered) : "";
  const correct = source === "correct" ? entered : other,
    incorrect = source === "incorrect" ? entered : other;
  const errors = {
    total:
      total && (!integer(total) || +total < 1 || +total > 300)
        ? "Enter 1 to 300."
        : "",
    attempted:
      attempted &&
      (!integer(attempted) ||
        +attempted > 300 ||
        (total && +attempted > +total))
        ? "Enter a whole number up to the total."
        : "",
    [source]:
      entered &&
      (!integer(entered) ||
        +entered > 300 ||
        (attempted && +entered > +attempted))
        ? "Enter a whole number up to attempted."
        : "",
  };
  const counts =
    total && attempted && entered && !Object.values(errors).some(Boolean)
      ? { total: +total, attempted: +attempted, correct: +correct }
      : null;
  return {
    correct,
    incorrect,
    errors,
    counts,
    live: counts && result(counts, paper),
  };
}
export function ordered(
  mocks: Mock[],
  paper: Paper,
  from = "",
  to = "9999-12-31",
) {
  return mocks
    .filter((m) => m.paper === paper && m.date >= from && m.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
}
export function pool(rows: Counts[]) {
  const attempted = sum(rows.map((m) => m.attempted)),
    correct = sum(rows.map((m) => m.correct)),
    total = sum(rows.map((m) => m.total));
  return {
    attempted,
    correct,
    total,
    accuracy: attempted ? correct / attempted : null,
  };
}
export function scored(m: Mock) {
  return { ...m, ...result(m, m.paper) };
}
export type Point = ReturnType<typeof scored>;
export function movement(a: Point, b: Point) {
  if (a.paper !== b.paper || a.type !== b.type) return null;
  const change = b.scaled - a.scaled;
  if (a.accuracy === null || b.accuracy === null)
    return { change, split: null };
  const g1 = (4 * a.accuracy - 1) / 3,
    g2 = (4 * b.accuracy - 1) / 3;
  return {
    change,
    split: {
      attempts: 100 * (b.x - a.x) * (g1 + g2),
      accuracy: 100 * (g2 - g1) * (a.x + b.x),
    },
  };
}
export function scenarios(m: Point, usual = m.accuracy) {
  return [...new Set([5, 10].map((n) => Math.min(n, m.blank)))]
    .filter(Boolean)
    .map((n) => ({
      n,
      gains: [1 / 3, 0.5, usual].map((p) =>
        p === null ? null : (n * m.q * (4 * p - 1)) / 3,
      ),
    }));
}
export function routes(goal: number, recent: Counts[]) {
  const { attempted, total, accuracy } = pool(recent);
  if (!total || !goal) return null;
  const attempts =
    accuracy !== null && accuracy > 0.25
      ? Math.ceil((100 * 3 * (goal / 200)) / (4 * accuracy - 1) - 1e-10)
      : Infinity;
  const same = Math.round((100 * attempted) / total);
  const correct = Math.ceil(((3 * goal) / 2 + same) / 4 - 1e-10);
  return {
    attempts: attempts <= 100 ? attempts : null,
    same,
    correct: correct <= same ? correct : null,
    accuracy,
  };
}

const mean = (a: number[]) => sum(a) / a.length;
export function bands(full: Point[]) {
  const groups = new Map<number, Point[]>();
  for (const m of full) {
    const lo = 10 * Math.min(9, Math.floor(10 * m.x));
    if (!groups.has(lo)) groups.set(lo, []);
    groups.get(lo)!.push(m);
  }
  const list = [...groups]
    .sort(([a], [b]) => a - b)
    .map(([lo, rows]) => ({
      lo,
      hi: lo === 90 ? 100 : lo + 9,
      n: rows.length,
      score: mean(rows.map((m) => m.scaled)),
      accuracy: pool(rows).accuracy,
    }));
  const ranked = list.filter((b) => b.n >= 3).sort((a, b) => b.score - a.score);
  return { list, best: ranked.length >= 2 ? ranked[0] : null };
}

// Weighted normal equations with columns x and x² and no intercept.
export function fit(rows: Point[]) {
  let xx = 0,
    xxx = 0,
    xxxx = 0,
    xy = 0,
    xxy = 0;
  for (const { x, total, correct } of rows) {
    const w = total * x * x;
    xx += w;
    xxx += w * x;
    xxxx += w * x * x;
    xy += x * correct;
    xxy += x * x * correct;
  }
  const det = xx * xxxx - xxx * xxx;
  if (det <= 1e-12 * xx * xxxx) return null;
  const b1 = (xy * xxxx - xxy * xxx) / det,
    b2 = (xxy * xx - xy * xxx) / det;
  return { b1, b2, peak: b2 < -1e-10 ? (4 * b1 - 1) / (-8 * b2) : null };
}
export const fittedScore = (
  f: NonNullable<ReturnType<typeof fit>>,
  x: number,
) => (200 * x * (4 * (f.b1 + f.b2 * x) - 1)) / 3;
export const contour = (marks: number, x: number) =>
  ((3 * marks) / 200 / x + 1) / 4;
type Spot = {
  kind: "more" | "span" | "early" | "rising" | "fewer" | "range";
  n: number;
  min: number;
  max: number;
  fit: ReturnType<typeof fit>;
  range?: [number, number];
  optimum?: number;
};
export function sweetSpot(
  full: Point[],
  length = full.at(-1)?.total ?? 100,
): Spot {
  const a = full.slice(-20),
    n = a.length;
  const xs = a.map((m) => m.x),
    min = n ? Math.min(...xs) : 0,
    max = n ? Math.max(...xs) : 0;
  const base = { n, min, max, fit: null };
  if (n < 8) return { ...base, kind: "more" };
  if (max - min < 0.12 - 1e-10) return { ...base, kind: "span" };
  const f = fit(a);
  const early: Spot = { ...base, kind: "early" };
  if (!f) return early;
  if (f.peak === null || f.peak > max + 1e-10)
    return { ...base, kind: "rising", fit: f };
  if (f.peak < min - 1e-10) return { ...base, kind: "fewer", fit: f };
  const optimum = f.peak * length,
    peaks = [optimum - 2, optimum + 2];
  for (let i = 0; i < n; i++) {
    const peak = fit(a.filter((_, j) => j !== i))?.peak;
    if (peak == null) return early;
    peaks.push(peak * length);
  }
  const lo = Math.floor(Math.min(...peaks) + 1e-8),
    hi = Math.ceil(Math.max(...peaks) - 1e-8);
  if (
    hi - lo > length * 0.15 + 1e-8 ||
    lo < min * length - 1e-8 ||
    hi > max * length + 1e-8
  )
    return early;
  return { ...base, fit: f, kind: "range", optimum, range: [lo, hi] };
}
const normalize = (s: string) => s.toLowerCase().replace(/[\s\p{P}]/gu, "");
export function focusHours(d: Data, today: string) {
  const hours = new Map<string, number>(),
    names = new Map(d.subjects.map((s) => [s.id, normalize(s.name)]));
  for (const name of names.values()) if (name) hours.set(name, 0);
  for (const e of clip(
    focus(d.entries.filter((e) => !e.archived)),
    Math.max(midnight(add(today, -29)), d.analyticsSince),
    midnight(add(today, 1)),
  )) {
    const name = names.get(e.subject);
    if (name) hours.set(name, hours.get(name)! + (e.end - e.start) / HOUR);
  }
  return hours;
}
export function subjects(
  rows: Point[],
  today: string,
  hours = new Map<string, number>(),
) {
  const single = rows.filter(
    (m) => m.type === "Sectional" && m.subjects.length === 1,
  );
  const combined = rows.filter(
    (m) => m.type === "Sectional" && m.subjects.length > 1,
  );
  const prior = pool(single).accuracy;
  const groups = new Map<string, Point[]>();
  for (const m of single) {
    const name = m.subjects[0].toLowerCase();
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name)!.push(m);
  }
  const list = [...groups.values()]
    .map((group) => {
      const last = group.at(-1)!,
        name = last.subjects[0];
      const { attempted, correct, accuracy } = pool(group),
        before = pool(group.slice(0, -1)).accuracy;
      return {
        name,
        attempted,
        accuracy,
        adjusted:
          prior === null ? null : (correct + 20 * prior) / (attempted + 20),
        ranked: attempted >= 30,
        direction:
          before === null || last.accuracy === null
            ? null
            : last.accuracy - before,
        days: gap(last.date, today),
        hours: hours.get(normalize(name)),
      };
    })
    .sort(
      (a, b) =>
        Number(b.ranked) - Number(a.ranked) ||
        (b.adjusted ?? 0) - (a.adjusted ?? 0),
    );
  const ranked = list.filter((s) => s.ranked),
    enough = ranked.length >= 2;
  const distinct =
    enough && ranked[0].adjusted! - ranked.at(-1)!.adjusted! >= 0.05 - 1e-10;
  return {
    list,
    combined,
    enough,
    strongest: distinct ? ranked[0] : null,
    weakest: distinct ? ranked.at(-1)! : null,
  };
}
export function form(rows: Point[]) {
  const recent = rows.slice(-5),
    values = recent.map((r) => r.scaled).sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  const median = values.length
    ? mean([values[middle], values[values.length - 1 - middle]])
    : null;
  const rolling = rows.map((_, i) =>
    i < 2 ? null : mean(rows.slice(i - 2, i + 1).map((m) => m.scaled)),
  );
  const best = rows.reduce<Point | null>(
    (a, b) => (!a || a.score < b.score ? b : a),
    null,
  );
  return {
    recent,
    median,
    low: values[0],
    best,
    rolling,
    cleared: recent.filter((r) => r.scaled >= 66).length,
  };
}
export function analysis(d: Data, paper: Paper, today: string, days: number) {
  const all = ordered(d.mocks, paper, "", today).map(scored);
  const from = days ? add(today, 1 - days) : "";
  const rows = all.filter((m) => m.date >= from);
  const latest = rows.at(-1);
  if (!latest) return null;
  const full = rows.filter((m) => m.type === "FLT/PYQ"),
    sectional = rows.filter((m) => m.type === "Sectional");
  const same = all.filter((m) => m.type === latest.type),
    previous = same.at(-2);
  const change = previous ? movement(previous, latest) : null;
  const spot = sweetSpot(full, size(paper)),
    bySubject = subjects(sectional, today, focusHours(d, today));
  const fullForm = form(full),
    sectionForm = form(sectional);
  const goal = paper === "GS" ? d.mockGoal.gs : 66;
  const recent = fullForm.recent.length ? fullForm.recent : sectionForm.recent;
  const usual = pool(same.filter((m) => m.date >= from).slice(-5)).accuracy;
  return {
    paper,
    rows,
    latest,
    previous,
    change,
    full,
    sectional,
    spot,
    bySubject,
    fullForm,
    sectionForm,
    goal,
    accuracy: pool(rows).accuracy,
    flt: pool(full),
    sections: pool(sectional),
    bands: bands(full),
    scenarios: scenarios(latest, usual),
    usual,
    recent,
    routes: paper === "GS" ? routes(goal, recent) : null,
    newBest:
      !!previous && same.slice(0, -1).every((m) => m.score < latest.score),
    scaled: rows.some((m) => m.max !== 200),
    margin: latest.scaled - 66,
  };
}
export type Analysis = NonNullable<ReturnType<typeof analysis>>;
type Insight = {
  id: string;
  title: string;
  detail: string;
  evidence: string;
  strength: "Early" | "Solid";
};
export function experiment(s: Analysis) {
  const { spot: t, paper } = s;
  const extra = Math.min(5, Math.round(size(paper) * (1 - t.max)));
  const evidence =
    "Based on " + t.n + " mocks. Harder papers can also lower attempts.";
  switch (t.kind) {
    case "more":
      return {
        title: "Find your attempt range",
        detail:
          "Log " +
          (8 - t.n) +
          " more full-length " +
          paper +
          (t.n === 7 ? " mock" : " mocks") +
          ".",
        evidence:
          "Vary attempts by at least 12 percentage points across tests.",
      };
    case "span":
      return {
        title: "Vary your attempts",
        detail: "Try a spread of 12 percentage points across full papers.",
        evidence,
      };
    case "early":
      return {
        title: "Early signal",
        detail: "Repeat 1 full paper near each end of your range.",
        evidence,
      };
    case "rising":
      return {
        title: "Marks were still rising",
        detail: extra
          ? "Try " + extra + " more questions than your highest count."
          : "You reached the end. Recheck 1 uncertain answer.",
        evidence,
      };
    case "fewer":
      return {
        title: "Fewer attempts may help",
        detail: "Leave your 5 least certain answers blank next time.",
        evidence,
      };
    case "range":
      return {
        title: "Try " + t.range!.join(" to ") + " attempts",
        detail: "Test this range on your next full " + paper + " paper.",
        evidence,
      };
  }
}
export function insights(s: Analysis): Insight[] {
  const ranked: { stake: number; item: Insight }[] = [];
  const push = (
    id: string,
    stake: number,
    title: string,
    detail: string,
    evidence: string,
    solid = false,
  ) => {
    ranked.push({
      stake,
      item: {
        id,
        title,
        detail,
        evidence,
        strength: solid ? "Solid" : "Early",
      },
    });
  };
  const {
    latest: m,
    previous,
    spot,
    bySubject,
    flt,
    sections,
    paper,
    change,
    margin,
  } = s;
  const csat = paper === "CSAT";
  const exp = experiment(s);
  const high =
    m.x >= 0.8 &&
    previous &&
    m.x > previous.x &&
    m.accuracy !== null &&
    previous.accuracy !== null &&
    m.accuracy < previous.accuracy;
  const low = m.x <= 0.75 && m.accuracy !== null && m.accuracy >= 0.75;
  const gain =
    spot.kind === "range"
      ? Math.max(
          0,
          fittedScore(spot.fit!, spot.fit!.peak!) -
            fittedScore(spot.fit!, s.full.at(-1)!.x),
        )
      : 0;
  if (csat && margin <= 10) {
    push(
      "margin",
      Math.max(10, 10 - margin),
      margin < 0
        ? fixed(-margin) + " below 66"
        : margin === 0
          ? "Right on 66"
          : fixed(margin) + " above 66",
      "Practise 1 timed set to protect your margin.",
      s.full.length
        ? s.fullForm.cleared +
            " of " +
            s.fullForm.recent.length +
            " recent full papers cleared 66."
        : "Scaled to a full CSAT paper.",
      s.fullForm.recent.length >= 3,
    );
  }
  if (
    high &&
    spot.kind !== "fewer" &&
    spot.kind !== "rising" &&
    spot.kind !== "range"
  ) {
    push(
      "over",
      Math.abs(change!.split!.accuracy),
      "Check the last " + Math.min(5, m.incorrect) + " errors",
      "Skip uncertain answers on your first pass.",
      "Attempts rose as accuracy fell from " +
        pct(previous.accuracy) +
        " to " +
        pct(m.accuracy) +
        ".",
    );
  } else if (
    low &&
    !csat &&
    spot.kind !== "rising" &&
    spot.kind !== "range" &&
    spot.kind !== "fewer"
  ) {
    const n = Math.min(m.blank, 5);
    push(
      "under",
      (n * m.q) / 3,
      "Revisit " + n + " blanks",
      "Start with questions where you ruled out two options.",
      pct(m.accuracy) + " accuracy with " + m.blank + " blank.",
    );
  }
  if (csat && margin > 10 && spot.kind !== "more") {
    push(
      "spot",
      0,
      "Protect your " + fixed(margin) + " mark margin",
      "Repeat your pace on 1 full paper.",
      exp.evidence,
    );
  } else
    push(
      "spot",
      gain,
      exp.title,
      exp.detail,
      exp.evidence,
      spot.kind === "range",
    );
  if (m.incorrect) {
    const share =
      m.marks > 0
        ? pct(m.penalty / m.marks) + " of your net marks."
        : m.incorrect + " incorrect answers.";
    push(
      "penalty",
      (m.penalty * 200) / m.max,
      fixed(m.penalty) + " lost to penalties",
      "Correct one wrong answer to gain " + fixed(m.fix) + " marks.",
      share,
      m.attempted >= 30,
    );
  }
  const weak = bySubject.weakest;
  if (weak) {
    const diff = bySubject.strongest!.adjusted! - weak.adjusted!;
    push(
      "weak",
      (((200 * 4) / 3) * diff * weak.attempted) /
        Math.max(1, sections.attempted),
      "Revisit " + weak.name,
      "Try 1 single-subject set before the next full paper.",
      pct(weak.accuracy) +
        " accuracy in " +
        weak.attempted +
        " attempts." +
        (weak.days >= 30 ? " Last tested " + weak.days + " days ago." : ""),
      true,
    );
  }
  const stale = bySubject.list
    .filter((x) => x !== weak && x.days >= 30)
    .sort((a, b) => b.days - a.days);
  if (stale.length)
    push(
      "stale",
      0,
      "Retest " + stale[0].name,
      "Schedule 1 short set after " + stale[0].days + " days away.",
      stale.length > 1
        ? "Also due after 30 days: " +
            stale
              .slice(1)
              .map((x) => x.name)
              .join(", ") +
            "."
        : "Last single-subject mock.",
      true,
    );
  if (flt.attempted >= 100 && sections.attempted >= 100) {
    const delta = sections.accuracy! - flt.accuracy!;
    if (Math.abs(delta) >= 0.08 - 1e-10)
      push(
        "gap",
        (((Math.abs(delta) * 4) / 3) * 200 * flt.attempted) / flt.total,
        +Math.abs(delta * 100).toFixed(2) + " point accuracy gap",
        delta > 0
          ? "Try a mixed set under full-paper timing."
          : "Review the weakest topics in your sectional sets.",
        "Sectional " +
          pct(sections.accuracy) +
          ", full papers " +
          pct(flt.accuracy) +
          ".",
        true,
      );
  }
  if (change && (s.newBest || Math.abs(change.change) >= 0.005)) {
    const improved = change.change > 0;
    const accuracyLed =
      change.split &&
      Math.abs(change.split.accuracy) > Math.abs(change.split.attempts);
    push(
      "change",
      Math.abs(change.change),
      s.newBest
        ? "New " + m.type + " best"
        : signed(change.change) +
            (m.max !== 200 || previous!.max !== 200 ? " scaled" : "") +
            " marks",
      improved
        ? "Repeat the same pacing for 1 more mock."
        : accuracyLed
          ? "Reserve 5 minutes for a final check."
          : "Compare your pacing across the last 2 mocks.",
      (s.newBest
        ? fixed(m.scaled) + " of 200, " + signed(change.change)
        : "Compared") +
        " with " +
        previous!.name +
        ".",
      s.newBest,
    );
  }
  if (
    !csat &&
    m.attempted &&
    m.blank &&
    !low &&
    !high &&
    spot.kind === "more"
  ) {
    const n = Math.min(5, m.blank);
    push(
      "scenario",
      (n * m.q) / 3,
      "Try " + n + " more 50:50s",
      "Mark your close calls and check them afterwards.",
      "At 50% accuracy, that averages " + signed((n * m.q) / 3) + " marks.",
    );
  }
  return ranked.sort((a, b) => b.stake - a.stake).map((r) => r.item);
}
export type Plot = "map" | "trend" | "attempts";
export function plotData(s: Analysis, kind: Plot, sectional = false) {
  const map = kind === "map",
    trend = kind === "trend",
    unit = size(s.paper);
  const rows = map ? s.rows : sectional ? s.sectional : s.full;
  const rolling = (sectional ? s.sectionForm : s.fullForm).rolling;
  const values = rows.map((r) =>
    map ? (r.accuracy === null ? 0 : r.accuracy * 100) : r.scaled,
  );
  const floor = Math.min(
    map ? 40 : 60,
    ...values,
    ...(s.goal ? [map ? 25 + 0.375 * s.goal : s.goal] : []),
  );
  const y0 = Math.floor(floor / 20) * 20,
    y1 = map ? 100 : Math.ceil(Math.max(100, s.goal, ...values) / 20) * 20;
  const x0 = Math.max(
    0,
    Math.min(0.5, Math.floor(Math.min(...rows.map((r) => r.x)) * 4) / 4),
  );
  const x = (rate: number) => (rate - x0) / (1 - x0);
  const y = (value: number) => (y1 - value) / (y1 - y0);
  const points = rows.map((m, i) => ({
    m,
    u: trend ? (rows.length === 1 ? 0.5 : i / (rows.length - 1)) : x(m.x),
    v: y(values[i]),
    average: trend ? rolling[i] : null,
  }));
  const contours = [0, 40, 80, 120, 160].filter(
    (n) =>
      n * 0.375 + 25 >= y0 &&
      (!s.goal || Math.abs(s.goal - n) > (y0 === 0 ? 30 : 20)),
  );
  if (s.goal) contours.push(s.goal);
  const curve = (start: number, end: number, fn: (x: number) => number) =>
    Array.from({ length: 101 }, (_, i) => {
      const rate = start + ((end - start) * i) / 100;
      return { u: x(rate), v: y(fn(rate)) };
    });
  const lines = contours.map((mark) => ({
    mark,
    end: y(mark * 0.375 + 25),
    path: curve(
      Math.max(x0, mark / 200, 1e-6),
      1,
      (r) => 100 * contour(mark, r),
    ),
  }));
  const spot = s.spot;
  const fitted = spot.fit
    ? curve(spot.min, spot.max, (r) => fittedScore(spot.fit!, r))
    : [];
  const range =
    spot.range && !trend ? spot.range.map((n) => x(n / unit)) : null;
  const ticks = (y1 - y0) / 20 > 5 ? 40 : 20;
  return {
    points,
    unit,
    lines,
    fitted,
    range,
    y,
    yticks: Array.from(
      { length: Math.floor((y1 - y0) / ticks) + 1 },
      (_, i) => y0 + i * ticks,
    ),
    xticks: Array.from({ length: 6 }, (_, i) => ({
      u: i / 5,
      label: Math.round(unit * (x0 + ((1 - x0) * i) / 5)),
    })),
    band: [y(Math.max(...cutoffs)), y(Math.min(...cutoffs))],
  };
}
