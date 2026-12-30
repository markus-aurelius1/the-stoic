import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { renderHidden } from "./renderVisibility";
import { lighting, artURL, type Landscape } from "./seasons";
import { useApp } from "./ui";
import { amount } from "./backdrop";
import type { Atmosphere } from "./model";
import { createWeather } from "./weather";

export function useMedia(query: string) {
  const [matched, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query),
      sync = () => set(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [query]);
  return matched;
}

export function Vista({
  scene,
  preview = false,
  air,
  ready,
  paused = false,
}: {
  scene: Landscape;
  preview?: boolean;
  air: Atmosphere;
  ready?: () => void;
  paused?: boolean;
}) {
  const { d, now } = useApp();
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const still = reduced || !d.settings.motion || air.paused || paused;
  const cycle =
    d.wallpapers.ground === "Black" || air.paused ? undefined : air.cycle;
  const economy = still || air.quality === "Battery saver";
  const [wake, sync] = useState(0);
  useEffect(() => {
    if (!cycle) return;
    const resume = () => {
      if (!renderHidden()) sync(Date.now());
    };
    document.addEventListener("visibilitychange", resume);
    document.addEventListener("stoic-visibility", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      document.removeEventListener("stoic-visibility", resume);
    };
  }, [!!cycle]);
  const grade = lighting(air.light, cycle, Math.max(wake, now), economy);
  const canvas = useRef<HTMLCanvasElement>(null),
    picture = useRef<HTMLImageElement>(null);
  const engine = useRef<ReturnType<typeof createWeather>>(undefined);
  const [fallback, show] = useState(true),
    [small, downsize] = useState(false);
  const [loaded, load] = useState(false);
  const intensity = 0.32 + amount(d.wallpapers.amount) * 1.08;
  useLayoutEffect(() => {
    if (!loaded) return;
    const renderer = createWeather(
      canvas.current!,
      picture.current!,
      scene,
      { air, intensity, still, grade },
      show,
    );
    engine.current = renderer;
    ready?.();
    return () => {
      renderer?.destroy();
      engine.current = undefined;
    };
  }, [loaded, scene]);
  useLayoutEffect(() => {
    engine.current?.update({ air, intensity, still, grade });
  }, [
    air.brightness,
    air.quality,
    air.lightning,
    grade.join(","),
    air.speed,
    intensity,
    still,
  ]);
  return (
    <div
      className="vista"
      aria-hidden
      data-id={scene.id}
      data-ready={loaded || undefined}
    >
      <img
        ref={picture}
        alt=""
        decoding="async"
        src={
          small
            ? artURL(scene, true)
            : preview && !scene.room && scene.kind !== "Minimal"
              ? "/scenery/" + scene.id + "-wide.webp"
              : artURL(scene)
        }
        style={{
          visibility: fallback ? "visible" : "hidden",
          filter:
            "brightness(" +
            air.brightness *
              (1 +
                0.04 * grade[0] +
                0.09 * grade[1] -
                0.1 * grade[2] -
                0.54 * grade[3]) +
            "%) sepia(" +
            grade[2] * 0.35 +
            ")",
        }}
        onLoad={() => load(true)}
        onError={() => {
          if (!small) downsize(true);
          else ready?.();
        }}
      />
      <canvas ref={canvas} hidden={fallback} />
      <div className="wall-tint" style={{ opacity: air.dim / 100 }} />
    </div>
  );
}
