import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { artURL, type Landscape } from "./seasons";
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
  const { d } = useApp();
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const still = reduced || !d.settings.motion || air.paused || paused;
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
      { air, intensity, still },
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
    engine.current?.update({ air, intensity, still });
  }, [
    air.brightness,
    air.quality,
    air.lightning,
    air.light,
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
          filter: "brightness(" + air.brightness + "%)",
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
