// The signature: snow gathers on the minutes while you work. Each numeral's
// upper edge is read from the font itself, so any size or typeface works. When
// a numeral changes, its snow slides off and starts again.
import { hash, random } from "./seed.ts";

function createEdge() {
  const cache = new Map<string, number[]>();
  return (char: string, font: string, w: number, h: number, base: number) => {
    const key = [char, font, w, h].join();
    const cached = cache.get(key);
    if (cached) return cached;
    if (cache.size > 60) cache.clear();
    const c = document.createElement("canvas"),
      g = c.getContext("2d", { willReadFrequently: true })!;
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.fillText(char, w / 2, base);
    const px = g.getImageData(0, 0, c.width, c.height).data,
      top = [];
    for (let x = 0; x < c.width; x++) {
      let y = 0;
      while (y < c.height && px[(y * c.width + x) * 4 + 3] < 128) y++;
      top.push(y < c.height ? y : -1);
    }
    cache.set(key, top);
    return top;
  };
}

/** How much a column can hold: flat tops keep snow, steep sides shed it. */
export function hold(top: number[], reach: number) {
  const jump = Math.max(2, reach / 3);
  const wide = Math.max(3, Math.round(reach / 2));
  // A sudden step is the side of a stroke, not somewhere snow can rest.
  const broken = (x: number) =>
    top[x - 1] < 0 ||
    top[x + 1] < 0 ||
    Math.abs(top[x] - (top[x - 1] ?? 1e4)) > jump ||
    Math.abs(top[x] - (top[x + 1] ?? 1e4)) > jump;
  return top.map((y, x) => {
    if (y < 0 || broken(x)) return 0;
    let l = 0,
      r = 0;
    while (
      l < wide &&
      top[x - l - 1] >= 0 &&
      Math.abs(top[x - l - 1] - top[x - l]) <= jump
    )
      l++;
    while (
      r < wide &&
      top[x + r + 1] >= 0 &&
      Math.abs(top[x + r + 1] - top[x + r]) <= jump
    )
      r++;
    const slope = l + r ? Math.abs((top[x + r] - top[x - l]) / (l + r)) : 0;
    const kept = Math.max(0, 1 - slope / 1.15),
      room = Math.min(1, ((Math.min(l, r) + 1) * 2) / wide);
    return kept * kept * (3 - 2 * kept) * Math.sqrt(room);
  });
}

/** The top edge of a card, following its rounded corners. */
function rounded(width: number, corner: number) {
  const out = Math.ceil(width);
  return Array.from({ length: out }, (_, x) => {
    const over = corner - Math.min(x, out - 1 - x);
    return over <= 0 ? 0 : corner - Math.sqrt(corner * corner - over * over);
  });
}
/** Full in the middle and thinning to nothing at both ends. */
const ledge = (n: number, taper: number) =>
  Array.from({ length: n }, (_, x) => {
    const t = Math.min(1, Math.min(x, n - 1 - x) / taper);
    return t * t * (3 - 2 * t);
  });

export function createSettle(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!,
    state = new Map<number, { char: string; since: number; drawn: number }>();
  let edge = createEdge(),
    metrics = "";
  let falling: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      life: number;
    }[] = [],
    last = 0;
  /**
   * digits: elements holding one character each. depth 0 to 1 is how far the
   * session has got. now is a timestamp in milliseconds.
   */
  const draw = (
    digits: HTMLElement[],
    {
      depth,
      now,
      color,
      under,
      still,
      flip,
    }: {
      depth: number;
      now: number;
      color: string;
      under: string;
      still: boolean;
      flip: boolean;
    },
  ) => {
    const box = canvas.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    const W = Math.round(box.width * dpr),
      H = Math.round(box.height * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, box.width, box.height);
    if (still) falling = [];
    digits.forEach((el) => {
      const i = Number(el.dataset.place);
      const char = el.textContent!,
        r = el.getBoundingClientRect(),
        css = getComputedStyle(el),
        size = parseFloat(css.fontSize);
      const x0 = r.left - box.left,
        y0 = r.top - box.top;
      g.font = css.fontWeight + " " + size + "px " + css.fontFamily;
      const key = [g.font, r.width, r.height, devicePixelRatio, flip].join();
      if (key !== metrics) {
        edge = createEdge();
        falling = [];
        metrics = key;
      }
      const m = g.measureText("0"),
        base =
          (r.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) /
            2 +
          m.fontBoundingBoxAscent;
      let s = state.get(i);
      if (!s) state.set(i, (s = { char, drawn: 0, since: now - 60000 }));
      const top = flip
        ? rounded(r.width, parseFloat(css.borderTopLeftRadius) || 0)
        : edge(char, g.font, r.width, r.height, base);
      if (s.char !== char) {
        if (!still && s.drawn > 1) {
          const next = random(hash(s.char + char + i));
          for (let k = 0; k < 16; k++)
            falling.push({
              x: x0 + r.width * (0.2 + next() * 0.6),
              y: y0 + (flip ? 0 : base - size * 0.7),
              vx: (next() - 0.5) * 26,
              vy: next() * 20,
              r: 0.7 + next() * 1.7,
              life: 1,
            });
        }
        Object.assign(s, { char, since: now, drawn: 0 });
      }
      const grown = still ? 1 : 1 - Math.exp(-(now - s.since) / 16000);
      const deep =
        size * (flip ? 0.085 : 0.07) * Math.min(1, 0.25 + depth * 0.75) * grown;
      s.drawn = deep;
      if (deep < 0.6) return;
      const reach = Math.round(size * 0.05),
        next = random(hash(char + i));
      // A card is one long ledge, so its snow lies in a drift.
      const bare = flip ? top.map(() => 1) : hold(top, reach);
      let cap = flip ? ledge(top.length, size * 0.42) : bare;
      const soft = Math.max(2, Math.round(size * 0.025));
      for (let pass = 0; pass < 2; pass++)
        cap = cap.map((_, x) => {
          let t = 0,
            n = 0;
          for (let d = -soft; d <= soft; d++)
            if (cap[x + d] !== undefined) {
              t += cap[x + d];
              n++;
            }
          return t / n;
        });
      const lump = Array.from({ length: 12 }, next);
      const bump = (x: number) => {
        const p = (x / r.width) * 9,
          k = Math.floor(p),
          f = p - k;
        return (
          0.78 +
          0.32 * (lump[k] + (lump[k + 1] - lump[k]) * f * f * (3 - 2 * f))
        );
      };
      let open = false;
      const up: number[][] = [],
        down: number[][] = [];
      const close = () => {
        if (up.length > 6) {
          g.beginPath();
          up.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
          for (const [x, y] of down.reverse()) g.lineTo(x, y);
          g.closePath();
          g.fillStyle = color;
          g.fill();
          // A thin cool line where it rests gives the snow weight.
          g.beginPath();
          down.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.strokeStyle = under;
          g.lineWidth = Math.max(1, size * 0.007);
          g.lineJoin = "round";
          g.stroke();
        }
        up.length = down.length = 0;
        open = false;
      };
      for (let x = 0; x < top.length; x++) {
        const d =
          top[x] < 0 || !bare[x] || top[x] > base - size * 0.3
            ? 0
            : cap[x] * bump(x) * deep;
        if (d < 0.35) {
          if (open) close();
          continue;
        }
        open = true;
        up.push([x0 + x, y0 + top[x] - d]);
        down.push([x0 + x, y0 + top[x] + Math.min(d * 0.45, size * 0.02)]);
      }
      if (open) close();
    });
    if (falling.length) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      g.fillStyle = color;
      for (const p of falling) {
        p.vy += 210 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt / 0.9;
        g.globalAlpha = Math.max(0, p.life);
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      falling = falling.filter((p) => p.life > 0);
    }
    last = now;
    return falling.length > 0;
  };
  return {
    draw,
    clear() {
      edge = createEdge();
      state.clear();
      falling = [];
      g.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
