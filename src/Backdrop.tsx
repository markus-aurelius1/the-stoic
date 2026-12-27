import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ImagePlus, Snowflake } from "lucide-react";
import { createSnow, scenes, type Scene } from "./snow.ts";
import { select, backdrops } from "./wallpaper.ts";
import { amount, progress } from "./backdrop.ts";
import { useApp } from "./ui";
import { environmentFiles } from "./store";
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
    shade: read("bank-shade"),
    light: read("lamp"),
    glow: Number(read("lamp-glow")),
  };
}

export function Backdrop({ scene }: { scene: Scene }) {
  const { d, page } = useApp(),
    { theme, accent, motion } = d.settings,
    { ground, amount: level } = d.wallpapers;
  const host = useRef<HTMLDivElement>(null),
    snow = useRef<ReturnType<typeof createSnow>>(undefined);
  const [reduced, reduce] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [stamp, tick] = useState(Date.now);
  const visible = page === "Focus Studio";
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => reduce(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!visible || !d.timer?.from) return;
    tick(Date.now());
    const interval = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [visible, d.timer?.from]);
  const depth = progress(
    d.timer ?? undefined,
    Math.max(stamp, d.timer?.from ?? 0),
  );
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
        amount: amount(level),
        progress: depth,
        still: !motion || reduced,
      });
  }, [visible, theme, accent, ground, scene, level, depth, motion, reduced]);
  return <div className="backdrop" ref={host} aria-hidden="true" />;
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
                v.settings.scene = "custom";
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

function Thumbnails({ upload }: { upload: () => void }) {
  const { d, save } = useApp(),
    { theme, accent, scene } = d.settings,
    { ground } = d.wallpapers;
  const grid = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = grid.current!,
      source = document.createElement("canvas");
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
  }, [theme, accent, ground]);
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

export function BackdropButton() {
  const { d, save, open, modal } = useApp(),
    p = d.wallpapers,
    images = d.photos.filter((a) => !a.archived);
  const [shown, show] = useState(false),
    [error, fail] = useState("");
  const button = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLElement>(null);
  function close() {
    show(false);
    button.current?.focus();
  }
  useEffect(() => {
    if (!shown) return;
    if (modal) {
      show(false);
      return;
    }
    panel.current?.focus();
    function outside(e: Event) {
      if (
        e.target instanceof Node &&
        !panel.current?.contains(e.target) &&
        !button.current?.contains(e.target)
      )
        e.type === "focusin" ? show(false) : close();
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
      <button ref={button} aria-expanded={shown} onClick={() => show(!shown)}>
        <Snowflake />
        Backdrop
      </button>
      {shown && (
        <section
          ref={panel}
          tabIndex={-1}
          className="backdrop-panel"
          aria-label="Backdrop"
        >
          <h2>Backdrop</h2>
          <Thumbnails
            upload={() => panel.current?.querySelector("input")?.click()}
          />
          <ImportImage fail={fail} done={close} />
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
                          v.settings.scene = "custom";
                          v.wallpapers.photo = a.id;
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
                    onClick={() =>
                      open({ type: "manage", collection: "photos" })
                    }
                  >
                    Rename or remove
                  </button>
                </div>
              ))}
            </>
          )}
        </section>
      )}
    </>
  );
}
