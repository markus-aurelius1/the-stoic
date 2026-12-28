// Vector artwork drawn for The Stoic: the streak flame, the medal shape and
// the goal ring. Shapes only, so they stay sharp at any size or scale.
import type { CSSProperties } from "react";
import {
  CalendarCheck,
  Clock3,
  Flame as FlameIcon,
  Star,
  Target,
  Timer,
  type LucideIcon,
} from "lucide-react";

const layers = [
  "M53 3C57 31 93 47 97 92C100 129 78 157 51 157C23 157 3 131 7 96C9 77 22 68 25 48C32 56 36 65 37 74C49 57 56 32 53 3Z",
  "M55 45C58 63 82 77 82 108C82 135 68 152 51 152C33 152 21 135 23 111C24 98 32 90 36 79C41 85 43 92 44 98C53 84 57 66 55 45Z",
  "M54 80C57 92 69 100 69 120C69 138 61 148 51 148C40 148 34 137 35 122C36 112 42 107 45 99C48 103 49 107 50 111C54 101 56 91 54 80Z",
  "M52 110C54 116 61 121 60 131C60 140 57 145 51 145C46 145 42 140 43 132C44 124 50 120 52 110Z",
];
/** Lit while the streak is alive. Each layer moves on its own slow rhythm. */
export function Flame({ lit = true, sparks = false }) {
  return (
    <svg
      className={lit ? "flame" : "flame out"}
      viewBox="0 0 104 160"
      aria-hidden
    >
      {sparks &&
        lit &&
        [
          [22, 40, 1.7],
          [82, 34, 2.1],
          [68, 14, 1.4],
          [34, 20, 1.2],
        ].map(([x, y, r], i) => (
          <circle
            className="spark"
            key={i}
            cx={x}
            cy={y}
            r={r}
            style={{ "--i": i } as CSSProperties}
          />
        ))}
      {layers.map((d, i) => (
        <path key={i} d={d} style={{ "--i": i } as CSSProperties} />
      ))}
    </svg>
  );
}

const shapes: Record<string, LucideIcon> = {
  Hours: Clock3,
  Streaks: FlameIcon,
  Sessions: Timer,
  Consistency: Target,
  "This month": CalendarCheck,
  Rank: Star,
};
/** A cut six-sided medal. The facets are flat tones, lit from the top left. */
export function Medallion({
  group,
  on = true,
  part = 0,
}: {
  group: string;
  on?: boolean;
  part?: number;
}) {
  const Shape = shapes[group] ?? Star,
    rim =
      "M50 3Q54 3 57.5 5L87.5 22.500Q94 26.3 94 34V70Q94 77.7 87.5 81.500L57.5 99Q50 103.3 42.5 99L12.5 81.500Q6 77.7 6 70V34Q6 26.3 12.5 22.500L42.5 5Q46 3 50 3Z";
  return (
    <span className={"medal" + (on ? " on" : "")} data-group={group}>
      <svg viewBox="0 0 100 104" aria-hidden>
        <path className="body" d={rim} />
        {on ? (
          <>
            <path
              className="light"
              d="M50 52L10 25Q11 23.3 12.5 22.500L42.5 5Q46 3 50 3Z"
            />
            <path
              className="dark"
              d="M50 52L90 79Q89 80.7 87.5 81.500L57.5 99Q54 101 50 101Z"
            />
            <path
              className="face"
              d="M50 15L79 32Q82 34 82 37V67Q82 70 79 72L50 89L21 72Q18 70 18 67V37Q18 34 21 32Z"
            />
          </>
        ) : (
          part > 0 && (
            <path
              className="part"
              d={rim}
              pathLength={100}
              strokeDasharray={Math.min(100, part * 100) + " 100"}
            />
          )
        )}
      </svg>
      <Shape />
    </span>
  );
}

export function Ring({
  part,
  size = 88,
  width = 8,
}: {
  part: number;
  size?: number;
  width?: number;
}) {
  const r = (size - width) / 2;
  return (
    <svg
      className="ring"
      width={size}
      height={size}
      viewBox={"0 0 " + size + " " + size}
      aria-hidden
    >
      <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={width} />
      <circle
        className={part >= 1 ? "value full" : "value"}
        cx={size / 2}
        cy={size / 2}
        r={r}
        strokeWidth={width}
        pathLength={100}
        // A zero-length round cap would still paint a dot.
        opacity={part > 0 ? 1 : 0}
        style={{ strokeDashoffset: 100 - Math.min(1, part) * 100 }}
      />
    </svg>
  );
}
