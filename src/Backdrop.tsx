import { renderHidden } from "./renderVisibility";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ReactNode } from "react";
import { ImagePlus, Images, ChevronRight } from "lucide-react";
import { createSnow, scenes, type Scene } from "./snow.ts";
import { select, backdrops } from "./wallpaper.ts";
import { amount, progress } from "./backdrop.ts";
import { useApp } from "./ui";
import { environmentFiles } from "./store";
import { seasons, landscapes, artURL, seasonOf, landscape } from "./seasons";
import "./backdrop.css";

function colours(node: HTMLElement) {
  const style = getComputedStyle(node);
  const read = (key: string) =>
    style
      .getPropertyValue("--" + key)
      .trim()
      .replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3");
  return {
    flake: read("flake"),
    shade: read("snow-shade"),
    snow: read("snow"),
    air: read("ground"),
    light: read("lamp"),
    glow: Number(read("lamp-glow")),
  };
}

export function Backdrop({ scene }: { scene: Scene }) {
  const { d, page, modal } = useApp(),
    { theme, accent, motion } = d.settings,
    { ground, amount: level, atmosphere } = d.wallpapers;
  const host = useRef<HTMLDivElement>(null),
    snow = useRef<ReturnType<typeof createSnow>>(undefined);
  const [reduced, reduce] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [stamp, tick] = useState(Date.now);
  const [contrast, setContrast] = useState(
    () => matchMedia("(forced-colors: active)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(forced-colors: active)");
    const update = () => setContrast(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const visible = page === "Focus Studio" && !contrast;
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => flushSync(() => reduce(query.matches));
    reduce(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!visible) return;
    let interval: number;
    function sync() {
      clearInterval(interval);
      if (renderHidden()) return;
      tick(Date.now());
      interval = window.setInterval(
        () => tick(Date.now()),
        d.timer?.from ? 1000 : 60000,
      );
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("stoic-visibility", sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("stoic-visibility", sync);
    };
  }, [visible, d.timer?.from]);
  const depth = progress(
    d.timer ?? undefined,
    Math.max(stamp, d.timer?.from ?? 0),
  );
  const finished = modal?.finished;
  const [bank, setBank] = useState<number>();
  useLayoutEffect(() => {
    if (!visible || !finished || !motion || reduced) {
      setBank(undefined);
      return;
    }
    setBank(1);
    let frame = 0;
    const delay = setTimeout(() => {
      const start = performance.now();
      function sink(now: number) {
        const t = Math.min(1, Math.max(0, (now - start) / 520));
        setBank(1 - t * t * (3 - 2 * t));
        if (t < 1) frame = requestAnimationFrame(sink);
      }
      frame = requestAnimationFrame(sink);
    }, 100);
    const skip = () => {
      clearTimeout(delay);
      cancelAnimationFrame(frame);
      setBank(0);
    };
    window.addEventListener("skip-recap", skip);
    return () => {
      window.removeEventListener("skip-recap", skip);
      clearTimeout(delay);
      cancelAnimationFrame(frame);
    };
  }, [finished, visible, motion, reduced]);
  useLayoutEffect(() => {
    if (!visible) return;
    const canvas = document.createElement("canvas");
    host.current!.append(canvas);
    snow.current = createSnow(canvas);
    return () => {
      snow.current?.destroy();
      snow.current = undefined;
      canvas.remove();
    };
  }, [visible]);
  useLayoutEffect(() => {
    if (visible)
      snow.current?.draw({
        ...colours(host.current!),
        scene,
        horizon: ground === "Black" ? 0 : new Date(stamp).getHours(),
        amount: amount(level),
        speed: atmosphere.speed / 100,
        quality: atmosphere.quality,
        progress: bank ?? depth,
        still: !motion || reduced || atmosphere.paused,
      });
  }, [
    visible,
    theme,
    accent,
    ground,
    scene,
    level,
    atmosphere.paused,
    atmosphere.speed,
    atmosphere.quality,
    depth,
    Math.floor(stamp / 60000),
    bank,
    motion,
    reduced,
  ]);
  return (
    <div
      className="backdrop"
      ref={host}
      aria-hidden="true"
      style={{
        filter:
          atmosphere.brightness === 100
            ? "none"
            : "brightness(" + atmosphere.brightness + "%)",
        opacity: 1 - atmosphere.dim / 100,
      }}
    />
  );
}

export function ImportImage({
  fail,
  done,
}: {
  fail: (text: string) => void;
  done?: () => void;
}) {
  const { save, open } = useApp();
  return (
    <input
      type="file"
      accept="image/*,video/*"
      onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        e.target.value = "";
        try {
          if (f.type.startsWith("image/")) (await createImageBitmap(f)).close();
          if (!/^(image|video)\//.test(f.type)) throw Error();
          const id = crypto.randomUUID();
          if (
            await save(
              (v) => {
                v.photos.push({ id, name: f.name, files: id });
                v.wallpapers.photo = id;
                select(v, "custom");
                v.wallpapers.rotation = "Off";
              },
              "Wallpaper imported",
              {
                media: [
                  ["scene", f],
                  ["environment:" + id, { art: f }],
                ],
                backup: true,
              },
            )
          ) {
            done?.();
            open(null);
          }
        } catch {
          fail("Unable to open this file. Try a different image.");
        }
      }}
    />
  );
}

export function useClassicTiles(key = "") {
  const { d } = useApp(),
    { theme, accent } = d.settings,
    { ground } = d.wallpapers;
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = grid.current!,
      source = document.createElement("canvas");
    if (!box?.querySelector("canvas[data-scene]")) return;
    source.style.cssText =
      "position:absolute;width:130px;height:81px;visibility:hidden";
    box.append(source);
    let renderer: ReturnType<typeof createSnow>;
    try {
      renderer = createSnow(source);
      const palette = colours(box);
      for (const id of backdrops) {
        const target = box.querySelector<HTMLCanvasElement>(
          '[data-scene="' + id + '"]',
        )!;
        if (!target) continue;
        target.width = 390;
        target.height = 244;
        renderer?.draw({ ...palette, scene: id, thumb: true, still: true });
        if (renderer)
          target.getContext("2d")?.drawImage(source, 0, 0, 390, 244);
      }
    } finally {
      renderer?.destroy();
      source.remove();
    }
  }, [theme, accent, ground, key]);
  return grid;
}
function Thumbnails({ upload }: { upload: () => void }) {
  const { d, save } = useApp(),
    { scene } = d.settings,
    grid = useClassicTiles();
  return (
    <div className="backdrop-grid" ref={grid}>
      {backdrops.map((id) => (
        <button
          key={id}
          aria-pressed={id === scene}
          onClick={() =>
            void save((v) => {
              select(v, id);
              v.wallpapers.rotation = "Off";
            }, "Backdrop changed")
          }
        >
          <canvas aria-hidden data-scene={id} />
          {scenes[id].name}
        </button>
      ))}
      <button aria-pressed={scene === "custom"} onClick={upload}>
        <span>
          <ImagePlus />
        </span>
        Your image
      </button>
    </div>
  );
}

export function ToolPanel({
  name,
  shortcut,
  icon,
  children,
}: {
  name: string;
  shortcut: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const { modal, d } = useApp(),
    [shown, show] = useState(false),
    [closing, fade] = useState(false);
  useEffect(() => {
    if (!closing) return;
    // A theme transition can delay the first frame. Only use a timeout
    // as a fallback if the exit animation is cancelled or disabled.
    const id = setTimeout(() => fade(false), 750);
    function replace(e: FocusEvent) {
      const next =
        e.target instanceof Element && e.target.closest(".backdrop-panel");
      if (next && next !== panel.current) fade(false);
    }
    document.addEventListener("focusin", replace);
    return () => {
      clearTimeout(id);
      document.removeEventListener("focusin", replace);
    };
  }, [closing]);
  const button = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLElement>(null);
  function close(restore = true) {
    fade(
      d.settings.motion &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    show(false);
    if (restore) button.current?.focus();
  }
  useEffect(() => {
    if (!shown) return;
    if (modal && modal.type !== "complete") {
      show(false);
      return;
    }
    panel.current?.focus();
    function outside(e: Event) {
      const target = e.target;
      if (
        !(target instanceof Element) ||
        panel.current?.contains(target) ||
        button.current?.contains(target)
      )
        return;
      if (e.type === "focusin") {
        close(false);
        return;
      }
      close();
      if (
        !target.closest("a,button,input,select,textarea,summary,[tabindex='0']")
      )
        e.preventDefault();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [shown, modal]);
  return (
    <>
      <button
        data-key={shortcut}
        ref={button}
        aria-expanded={shown}
        onClick={() => {
          if (shown) close();
          else {
            fade(false);
            show(true);
          }
        }}
      >
        {icon}
        {name}
      </button>
      {(shown || closing) && (
        <section
          inert={closing}
          onAnimationEnd={(event) => {
            if (
              event.target === event.currentTarget &&
              event.animationName === "panel-close"
            )
              fade(false);
          }}
          ref={panel}
          tabIndex={-1}
          className="backdrop-panel"
          aria-label={name}
        >
          <h2>{name === "Backdrop" ? "Backdrop Studio" : name}</h2>
          {children}
        </section>
      )}
    </>
  );
}
export function BackdropButton() {
  const { d, save, open } = useApp(),
    p = d.wallpapers,
    images = d.photos.filter((a) => !a.archived);
  const [error, fail] = useState("");
  const input = useRef<HTMLDivElement>(null);
  return (
    <ToolPanel name="Backdrop" shortcut="b" icon={<Images />}>
      <div ref={input}>
        <div className="season-strip">
          {seasons.map((season) => {
            const active = landscape(d.settings.scene);
            const cover =
              active?.season === season
                ? active
                : landscapes.find((s) => s.season === season)!;
            return (
              <button
                key={season}
                aria-pressed={seasonOf(d.settings.scene) === season}
                onClick={() => open({ type: "scene", text: season })}
              >
                <img src={artURL(cover, true)} alt="" />
                {season}
              </button>
            );
          })}
        </div>
        <button
          className="browse-studio"
          aria-label="Wallpapers"
          onClick={() => open({ type: "scene" })}
        >
          Wallpapers <ChevronRight />
        </button>
        <Thumbnails
          upload={() => input.current?.querySelector("input")?.click()}
        />
        <ImportImage fail={fail} />
        {error && <p role="alert">{error}</p>}
        <div className="backdrop-row">
          Amount
          <div>
            {(["Light", "Medium", "Heavy"] as const).map((value) => (
              <button
                key={value}
                aria-pressed={p.amount === value}
                onClick={() =>
                  void save((v) => {
                    v.wallpapers.amount = value;
                  }, "Amount changed")
                }
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <div className="backdrop-row">
          Background colour
          <div>
            {(["Appearance", "Black"] as const).map((value) => (
              <button
                key={value}
                aria-pressed={p.ground === value}
                onClick={() =>
                  void save((v) => {
                    v.wallpapers.ground = value;
                  }, "Background colour changed")
                }
              >
                {value === "Black" ? "Always black" : "Match appearance"}
              </button>
            ))}
          </div>
        </div>
        <div className="backdrop-row">
          Clock style
          <div>
            {(["Flip cards", "Digital"] as const).map((value) => (
              <button
                key={value}
                aria-pressed={d.settings.flip === (value === "Flip cards")}
                onClick={() =>
                  void save((v) => {
                    v.settings.flip = value === "Flip cards";
                  }, "Clock style changed")
                }
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        {images.length > 0 && (
          <>
            <div className="backdrop-row">
              <h3>Your images</h3>
              <button onClick={() => open({ type: "scene", text: "Adjust" })}>
                Adjust
              </button>
            </div>
            {images.map((a) => (
              <div className="backdrop-row" key={a.id}>
                <button
                  onClick={async () => {
                    const file = (
                      await environmentFiles(a.files).catch(() => undefined)
                    )?.art;
                    if (!file)
                      return fail("Image missing. Choose another image.");
                    await save(
                      (v) => {
                        v.wallpapers.photo = a.id;
                        select(v, "custom");
                        v.wallpapers.rotation = "Off";
                      },
                      "Image selected",
                      { backup: true, media: [["scene", file]] },
                    );
                  }}
                >
                  {a.name}
                </button>
                <button
                  onClick={() => open({ type: "manage", collection: "photos" })}
                >
                  Rename or remove
                </button>
              </div>
            ))}
          </>
        )}
      </div>
    </ToolPanel>
  );
}
