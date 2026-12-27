import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  angle: number;
  spin: number;
  kind: "dot" | "bokeh" | "crystal";
}

function makeDotSprite(color: string, soft: boolean): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (soft) {
    g.addColorStop(0, color.replace("ALPHA", "0.95"));
    g.addColorStop(0.35, color.replace("ALPHA", "0.55"));
    g.addColorStop(0.7, color.replace("ALPHA", "0.14"));
    g.addColorStop(1, color.replace("ALPHA", "0"));
  } else {
    g.addColorStop(0, color.replace("ALPHA", "1"));
    g.addColorStop(0.45, color.replace("ALPHA", "0.85"));
    g.addColorStop(0.78, color.replace("ALPHA", "0.28"));
    g.addColorStop(1, color.replace("ALPHA", "0"));
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeCrystalSprite(color: string): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const half = size / 2;
  ctx.translate(half, half);
  ctx.strokeStyle = color.replace("ALPHA", "0.95");
  ctx.lineCap = "round";
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -24);
    ctx.stroke();
    // Delicate side branches
    ctx.lineWidth = 1.9;
    for (const [y, len] of [
      [-11, 7],
      [-17, 5.5],
    ]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(-len, y - len * 0.72);
      ctx.moveTo(0, y);
      ctx.lineTo(len, y - len * 0.72);
      ctx.stroke();
    }
    ctx.lineWidth = 2.6;
    ctx.restore();
  }
  return c;
}

function spawn(width: number, height: number, scatter: boolean): Flake {
  const roll = Math.random();
  let kind: Flake["kind"] = "dot";
  let r: number;
  let vy: number;
  let alpha: number;
  let swayAmp: number;
  if (roll < 0.52) {
    // Distant gentle flakes
    r = 1.1 + Math.random() * 1.4;
    vy = 16 + Math.random() * 18;
    alpha = 0.24 + Math.random() * 0.28;
    swayAmp = 8 + Math.random() * 14;
  } else if (roll < 0.87) {
    // Mid-layer crisp soft flakes
    r = 2.2 + Math.random() * 2.0;
    vy = 30 + Math.random() * 26;
    alpha = 0.48 + Math.random() * 0.34;
    swayAmp = 16 + Math.random() * 22;
  } else if (roll < 0.945) {
    // Foreground bokeh flakes
    kind = "bokeh";
    r = 5.2 + Math.random() * 4.5;
    vy = 42 + Math.random() * 28;
    alpha = 0.22 + Math.random() * 0.26;
    swayAmp = 24 + Math.random() * 26;
  } else {
    // Delicate rotating 6-point crystal flakes
    kind = "crystal";
    r = 4.6 + Math.random() * 3.8;
    vy = 26 + Math.random() * 22;
    alpha = 0.42 + Math.random() * 0.34;
    swayAmp = 18 + Math.random() * 20;
  }
  return {
    x: Math.random() * width,
    y: scatter ? Math.random() * height : -r * 2 - Math.random() * 24,
    r,
    vy,
    vx: (Math.random() - 0.45) * 6,
    swayAmp,
    swayFreq: 0.45 + Math.random() * 0.65,
    phase: Math.random() * Math.PI * 2,
    alpha,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.9,
    kind,
  };
}

export function Snowfall({
  active = true,
  overlay = false,
  dark = true,
}: {
  active?: boolean;
  overlay?: boolean;
  dark?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = ref.current;
    if (!canvas) return;
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const baseRgb = dark ? "255,255,255" : "130,165,208";
    const color = `rgba(${baseRgb},ALPHA)`;
    const dotSprite = makeDotSprite(color, false);
    const bokehSprite = makeDotSprite(color, true);
    const crystalSprite = makeCrystalSprite(color);

    let width = 1;
    let height = 1;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    function resize() {
      const box = canvas!.parentElement;
      const w = overlay
        ? window.innerWidth
        : Math.max(1, box?.clientWidth || 1);
      const h = overlay
        ? window.innerHeight
        : Math.max(1, box?.clientHeight || 1);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = w;
      height = h;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      canvas!.style.width = w + "px";
      canvas!.style.height = h + "px";
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Gentle density scaled to area (roughly ~95 flakes at 1440×900, capped cleanly for 4K)
      const target = Math.max(
        34,
        Math.min(150, Math.round((w * h) / (overlay ? 13500 : 12000))),
      );
      if (flakes.length === 0) {
        flakes = Array.from({ length: target }, () => spawn(w, h, true));
      } else if (flakes.length < target) {
        while (flakes.length < target) flakes.push(spawn(w, h, true));
      } else if (flakes.length > target) {
        flakes.length = target;
      }
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;

      // Soft global winter breeze shifting smoothly back and forth
      const breeze =
        Math.sin(elapsed * 0.22) * 14 + Math.sin(elapsed * 0.09) * 8;

      ctx!.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const depth =
          f.kind === "bokeh"
            ? 1.25
            : f.kind === "crystal"
              ? 0.95
              : f.r > 2.1
                ? 0.9
                : 0.48;
        const sway =
          Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp * dt * 0.9;
        f.x += (f.vx + breeze * depth) * dt + sway;
        f.y += f.vy * dt;
        f.angle += f.spin * dt;

        const pad = f.r * 3 + 12;
        if (f.y > height + pad) {
          flakes[i] = spawn(width, height, false);
          continue;
        }
        if (f.x < -pad) f.x = width + pad * 0.6;
        else if (f.x > width + pad) f.x = -pad * 0.6;

        ctx!.globalAlpha = f.alpha;
        const d = f.r * 2.2;
        if (f.kind === "crystal") {
          ctx!.save();
          ctx!.translate(f.x, f.y);
          ctx!.rotate(f.angle);
          ctx!.drawImage(crystalSprite, -d, -d, d * 2, d * 2);
          ctx!.restore();
        } else if (f.kind === "bokeh") {
          ctx!.drawImage(bokehSprite, f.x - d, f.y - d, d * 2, d * 2);
        } else {
          ctx!.drawImage(dotSprite, f.x - d, f.y - d, d * 2, d * 2);
        }
      }
      ctx!.globalAlpha = 1;
    }

    resize();
    const onMotion = () => {
      if (mq.matches) {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, width, height);
      }
    };
    mq.addEventListener("change", onMotion);

    let ro: ResizeObserver | undefined;
    if (overlay) {
      window.addEventListener("resize", resize);
    } else if (canvas.parentElement) {
      ro = new ResizeObserver(resize);
      ro.observe(canvas.parentElement);
    }

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      mq.removeEventListener("change", onMotion);
      if (overlay) window.removeEventListener("resize", resize);
      ro?.disconnect();
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, overlay, dark]);

  if (!active) return null;
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={overlay ? "app-snow" : "wall-snow"}
    />
  );
}
