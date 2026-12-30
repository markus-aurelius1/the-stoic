import { renderHidden } from "./renderVisibility.ts";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { X, Headphones } from "lucide-react";
import { useApp, useAppDialog, Check as Toggle, Tabs } from "./ui";
import { Backdrop } from "./Backdrop.tsx";
import { isScene } from "./snow.ts";
import { removeRows } from "./management";
import { background, environmentFiles } from "./store";
import { useEnvironmentAudio } from "./SoundStudio";
import {
  atmosphereSchema,
  type Atmosphere,
  lookSchema,
  type Look,
  type Data,
} from "./model";
import { catalogue, nextBackdrop, sceneName, select } from "./wallpaper.ts";
import { useMedia, Vista } from "./Landscape";
import { Gallery } from "./SceneGallery";
import { landscape, lights, seasons } from "./seasons";
import "./wallpapers.css";
export { sceneName };
type Prefs = Data["wallpapers"];

function Rotation() {
  const { d, save, modal, now } = useApp(),
    p = d.wallpapers;
  const period =
    p.rotation === "Time of day"
      ? Math.floor(new Date(now).getHours() / 6)
      : p.rotation === "Interval"
        ? Math.floor(now / (p.minutes * 60000))
        : p.rotation === "New session"
          ? d.timer?.id
          : "";
  const previous = useRef({ mode: "Off", period });
  useEffect(() => {
    if (modal || p.rotation === "Off") {
      if (!modal) previous.current.mode = "Off";
      return;
    }
    const old = previous.current;
    previous.current = { mode: p.rotation, period };
    if (
      (old.mode !== p.rotation && p.rotation !== "Time of day") ||
      (old.mode === p.rotation && old.period === period) ||
      period === undefined
    )
      return;
    const next = nextBackdrop(d);
    if (next && next !== d.settings.scene)
      void save((v) => select(v, next), undefined, { passive: true });
  }, [period, p.rotation, !!modal]);
  return null;
}
function style(l: Look): CSSProperties {
  return {
    objectFit:
      l.fit === "Fit" ? "contain" : l.fit === "Stretch" ? "fill" : "cover",
    objectPosition: l.x + "% " + l.y + "%",
    filter:
      l.brightness === 100 &&
      l.saturation === 100 &&
      l.contrast === 100 &&
      !l.blur
        ? "none"
        : "brightness(" +
          l.brightness +
          "%) contrast(" +
          l.contrast +
          "%) saturate(" +
          l.saturation +
          "%)" +
          (l.blur ? " blur(" + l.blur + "px)" : ""),
  };
}
function Surface({
  look,
  motion,
  ready,
}: {
  look: Look;
  motion: boolean;
  ready?: () => void;
}) {
  const { open, page } = useApp();
  const [frame, show] = useState<{ url: string; video: boolean }>();
  const [error, fail] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    let url = "",
      revision = 0;
    async function refresh() {
      const id = ++revision;
      const file = await background().catch(() => undefined);
      if (id !== revision) return;
      if (url) URL.revokeObjectURL(url);
      fail(!file);
      if (!file) ready?.();
      url = file ? URL.createObjectURL(file) : "";
      show(file ? { url, video: file.type.startsWith("video/") } : undefined);
    }
    void refresh();
    window.addEventListener("new-scene", refresh);
    return () => {
      revision++;
      window.removeEventListener("new-scene", refresh);
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
  useEffect(() => {
    const player = video.current;
    if (!player) return;
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      if (!player) return;
      if (!motion || query.matches || renderHidden()) player.pause();
      else void player.play().catch(() => {});
    }
    sync();
    query.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("stoic-visibility", sync);
    return () => {
      query.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("stoic-visibility", sync);
    };
  }, [frame, motion]);
  return (
    <div className="wall-surface">
      {frame &&
        !error &&
        (frame.video ? (
          <video
            ref={video}
            src={frame.url}
            style={style(look)}
            muted
            loop
            playsInline
            onLoadedData={ready}
            onError={() => {
              fail(true);
              ready?.();
            }}
          />
        ) : (
          <img
            src={frame.url}
            style={style(look)}
            alt=""
            onLoad={ready}
            onError={() => {
              fail(true);
              ready?.();
            }}
          />
        ))}
      {!error && (
        <div className="wall-tint" style={{ opacity: look.dim / 100 }} />
      )}
      {error &&
        page === "Focus Studio" &&
        createPortal(
          <button
            className="missing-image"
            onClick={() => open({ type: "scene" })}
          >
            Choose another image
          </button>,
          document.querySelector(".app")!,
        )}
    </div>
  );
}
function Stage() {
  const { d, modal } = useApp(),
    p = d.wallpapers,
    { scene, motion } = d.settings;
  const still = useMedia("(prefers-reduced-motion: reduce)") || !motion;
  const [held, hold] = useState(scene),
    [ready, loaded] = useState("");
  const changing = held !== scene && !(isScene(held) && isScene(scene));
  const shown = changing ? [held, scene] : [scene];
  useEffect(() => {
    if (!changing) {
      hold(scene);
      loaded("");
      return;
    }
    if (ready !== scene && !isScene(scene)) return;
    const wait = setTimeout(
      () => {
        hold(scene);
        loaded("");
      },
      still ? 0 : 940,
    );
    return () => clearTimeout(wait);
  }, [scene, ready, changing, still]);
  return (
    <>
      {shown.map((id, i) => {
        const art = landscape(id),
          done = () => loaded(id);
        return (
          <div
            className="stage-layer"
            key={isScene(id) ? "classic" : id}
            data-enter={(i === 1 && motion) || undefined}
            data-visible={i === 0 || ready === id || isScene(id) || undefined}
          >
            {art ? (
              <Vista
                scene={art}
                ready={done}
                air={p.atmosphere}
                paused={modal?.type === "scene" || id !== scene}
              />
            ) : isScene(id) ? (
              <Backdrop scene={id} />
            ) : (
              <Surface look={p.look} motion={motion} ready={done} />
            )}
          </div>
        );
      })}
    </>
  );
}

export function Environment() {
  const { page, d } = useApp();
  const contrast = useMedia("(forced-colors: active)");
  return (
    <div
      className="environment"
      style={
        { "--haze": d.wallpapers.atmosphere.haze / 100 } as React.CSSProperties
      }
      aria-hidden
    >
      <Rotation />
      {page === "Focus Studio" && !contrast && <Stage />}
    </div>
  );
}

function Air({
  draft,
  preview,
}: {
  draft: Partial<Atmosphere>;
  preview: (value: Partial<Atmosphere>) => void;
}) {
  const { d, save } = useApp(),
    p = d.wallpapers,
    a = { ...p.atmosphere, ...draft };
  const dragging = useRef(false);
  const scene = landscape(d.settings.scene);
  function set(patch: Partial<Atmosphere>) {
    void save((v) => Object.assign(v.wallpapers.atmosphere, patch), undefined, {
      group: "air:" + Object.keys(patch)[0],
    });
  }
  return (
    <div>
      <div className="row between">
        <h3>Atmosphere</h3>
        <button
          onClick={() =>
            set({ ...atmosphereSchema.parse({}), cycle: undefined })
          }
        >
          Reset effects
        </button>
      </div>
      <div className="row between wrap">
        <span>Intensity</span>
        <Tabs
          label="Intensity"
          options={["Light", "Medium", "Heavy"] as const}
          value={p.amount}
          pick={(n) =>
            void save((v) => {
              v.wallpapers.amount = n;
            })
          }
        />
      </div>
      {scene && (
        <Toggle
          name="Pause weather"
          value={a.paused}
          on={(paused) => set({ paused })}
        />
      )}
      {(
        [
          ["haze", "Background haze", 0, 100],
          ["speed", "Animation speed", 25, 175],
          ["brightness", "Brightness", 0, 150],
          ["dim", "Dimming", 0, 90],
        ] as const
      )
        .filter(([k]) => scene || k !== "haze")
        .map(([k, label, min, max]) => (
          <label className="wall-range" key={k}>
            {label}
            <input
              type="range"
              min={min}
              max={max}
              value={a[k]}
              aria-label={label}
              onPointerDown={(e) => {
                dragging.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={(e) => {
                if (!dragging.current) return;
                dragging.current = false;
                set({ [k]: +e.currentTarget.value });
                preview({});
              }}
              onPointerCancel={() => {
                dragging.current = false;
                preview({});
              }}
              onBlur={() => {
                dragging.current = false;
                preview({});
              }}
              onChange={(e) => {
                const patch = { [k]: +e.target.value };
                if (dragging.current) preview(patch);
                else set(patch);
              }}
            />
            <output>{a[k]}%</output>
          </label>
        ))}
      {scene && (
        <label className="row between line">
          Lighting
          <select
            aria-label="Lighting"
            value={a.cycle ? "Local time" : a.light}
            onChange={(e) =>
              e.target.value === "Local time"
                ? void save((v) => {
                    v.wallpapers.rotation = "Off";
                    v.wallpapers.atmosphere.cycle = [6, 9, 17, 20];
                  }, "Local lighting enabled")
                : set({
                    light: e.target.value as Atmosphere["light"],
                    cycle: undefined,
                  })
            }
          >
            {[...lights, "Local time"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      )}
      {scene && a.cycle && (
        <div>
          <p>
            Local hours · keeps this backdrop.{" "}
            {p.ground === "Black"
              ? "Paused on black."
              : a.paused
                ? "Resume effects to follow the clock."
                : "Choose a fixed light above to stop."}
          </p>
          <div className="two">
            {["Dawn", "Daytime", "Dusk", "Night"].map((phase, i) => (
              <label key={phase}>
                {phase}
                <select
                  aria-label={phase + " hour"}
                  value={a.cycle![i]}
                  onChange={(e) => {
                    const cycle = [...a.cycle!] as NonNullable<
                      Atmosphere["cycle"]
                    >;
                    cycle[i] = Number(e.target.value);
                    set({ cycle });
                  }}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option
                      value={h}
                      disabled={
                        h <= (a.cycle![i - 1] ?? -1) ||
                        h >= (a.cycle![i + 1] ?? 24)
                      }
                      key={h}
                    >
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
      )}
      <label className="row between line">
        Quality
        <select
          aria-label="Quality"
          value={a.quality}
          onChange={(e) =>
            set({ quality: e.target.value as Atmosphere["quality"] })
          }
        >
          {["Adaptive", "Battery saver", "High"].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      {scene?.season === "Monsoon" && (
        <div className="row wrap">
          <Toggle
            name="Lightning"
            value={a.lightning}
            on={(lightning) => set({ lightning })}
          />
        </div>
      )}
    </div>
  );
}

function Tune({ look, adjust }: { look: Look; adjust: (l: Look) => void }) {
  const [draft, preview] = useState<Partial<Atmosphere>>({});
  const { d, set, save } = useApp(),
    s = d.settings,
    p = d.wallpapers;
  function change(update: Partial<Prefs>) {
    void save((v) => Object.assign(v.wallpapers, update));
  }
  return (
    <div className="wall-scroll wall-tune">
      {landscape(s.scene) && (
        <div className="wall-sample tune-preview">
          <div
            className="haze-preview"
            style={{ opacity: (draft.haze ?? p.atmosphere.haze) / 100 }}
          />{" "}
          <span aria-hidden className={"tune-clock" + (s.flip ? " split" : "")}>
            <span>25</span>
            <span>00</span>
          </span>
          <Vista
            scene={landscape(s.scene)!}
            air={{ ...p.atmosphere, ...draft }}
            preview
          />
        </div>
      )}
      <div>
        {s.scene === "custom" && (
          <div className="wall-sample">
            <Surface look={look} motion={s.motion} />
          </div>
        )}
        <div className="row between">
          <h3>Timer</h3>
          <select
            aria-label="Clock style"
            value={s.flip ? "Flip clock" : "Digital"}
            onChange={(e) => set({ flip: e.target.value === "Flip clock" })}
          >
            <option>Digital</option>
            <option>Flip clock</option>
          </select>
        </div>
        <div className="row wrap">
          <Toggle
            name="Motion"
            value={s.motion}
            on={(motion) => set({ motion })}
          />
          <Toggle
            name="Show quotes"
            value={s.quotes}
            on={(quotes) => set({ quotes })}
          />
        </div>
        <h3>Automatic rotation</h3>
        <div className="row wrap">
          <select
            aria-label="Rotation"
            value={p.rotation}
            onChange={(e) =>
              change({
                rotation: e.target.value as Prefs["rotation"],
                ...(e.target.value !== "Off" && p.atmosphere.cycle
                  ? { atmosphere: { ...p.atmosphere, cycle: undefined } }
                  : {}),
                ...(p.rotation === "Off" &&
                landscape(s.scene) &&
                p.pool === "All"
                  ? { pool: "Current season" }
                  : {}),
              })
            }
          >
            {["Off", "Time of day", "New session", "Interval"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          {p.rotation === "Interval" && (
            <select
              aria-label="Interval"
              value={p.minutes}
              onChange={(e) => change({ minutes: +e.target.value })}
            >
              {[1, 5, 15, 30, 60, 120].map((n) => (
                <option value={n} key={n}>
                  {n} min
                </option>
              ))}
            </select>
          )}
          {p.rotation !== "Off" && (
            <select
              aria-label="Rotate through"
              value={p.pool}
              onChange={(e) => change({ pool: e.target.value })}
            >
              {["All", "Current season", "Favourites"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
        </div>
        {p.rotation !== "Off" &&
          p.pool === "Favourites" &&
          !p.liked.some((id) => catalogue.includes(id)) && (
            <p>Add a favourite to start rotation.</p>
          )}
      </div>
      {s.scene !== "custom" ? (
        <Air draft={draft} preview={preview} />
      ) : (
        <div>
          <div className="row between">
            <h3>Picture</h3>
            <button onClick={() => adjust(lookSchema.parse({}))}>
              Reset picture
            </button>
          </div>
          <div className="row">
            {(["Fill", "Fit", "Stretch"] as const).map((f) => (
              <button
                key={f}
                aria-pressed={look.fit === f}
                onClick={() => adjust({ ...look, fit: f })}
              >
                {f}
              </button>
            ))}
          </div>
          {(
            [
              ["x", "Horizontal position", 100],
              ["y", "Vertical position", 100],
              ["brightness", "Brightness", 160],
              ["dim", "Dimming", 90],
              ["blur", "Blur", 24],
              ["saturation", "Saturation", 200],
              ["contrast", "Contrast", 160],
            ] as const
          ).map(([k, label, max]) => (
            <label key={k} className="wall-range">
              <span>{label}</span>
              <input
                type="range"
                min={0}
                max={max}
                value={look[k]}
                onChange={(e) => adjust({ ...look, [k]: +e.target.value })}
              />
              <output>
                {look[k]}
                {k === "blur" ? "px" : "%"}
              </output>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
function Environments() {
  const { d, open, save } = useApp(),
    p = d.wallpapers,
    audio = useEnvironmentAudio(),
    [name, type] = useState("");
  const current = d.settings.scene;
  const [error, fail] = useState("");
  async function record() {
    const n = name.trim();
    try {
      const art = current === "custom" ? await background() : undefined;
      if (current === "custom" && !art) throw Error();
      const files = art || audio.localSong ? crypto.randomUUID() : undefined;

      const old = p.saved.find((a) => a.name === n);
      const ok = await save(
        (v) => {
          v.wallpapers.saved = [
            {
              name: n,
              files,
              scene: current,
              look: p.look,
              motion: d.settings.motion,
              atmosphere: p.atmosphere,
              amount: p.amount,
              ...audio.snapshot,
            },
            ...v.wallpapers.saved.filter((a) => a.name !== n),
          ];
        },
        "Environment saved",
        {
          backup: !!old,
          media: files
            ? [["environment:" + files, { art, song: audio.localSong }]]
            : [],
        },
      );
      if (ok) {
        type("");
        fail("");
      } else fail("Environment not saved. Check free space.");
    } catch {
      fail("Unable to save local files. Check free space and try again.");
    }
  }
  async function recall(a: Prefs["saved"][number]) {
    try {
      const files = a.files ? await environmentFiles(a.files) : undefined;
      if (a.files && !files) throw Error();

      if (
        await save(
          (v) => {
            if (files?.art) delete v.wallpapers.photo;
            select(v, a.scene);
            v.wallpapers.rotation = "Off";
            if (a.atmosphere) v.wallpapers.atmosphere = a.atmosphere;
            if (a.amount) v.wallpapers.amount = a.amount;
            v.wallpapers.look = a.look;
            v.settings.motion = a.motion;
          },
          "Environment applied",
          files?.art ? { backup: true, media: [["scene", files.art]] } : false,
        )
      ) {
        audio.restore(a, a.name, files?.song);
        open(null);
      }
    } catch {
      fail("The media for this environment is unavailable on this device.");
    }
  }

  return (
    <div className="wall-scroll">
      <h3>My environments</h3>
      <p>
        Choose a backdrop and mix sounds in Sound Studio. Save the picture
        settings, motion, ambient layers and selected station or piano track
        together.
      </p>
      <div className="row wrap">
        <button onClick={() => open({ type: "sounds" })}>
          <Headphones /> Sound Studio
        </button>
        <input
          aria-label="Environment name"
          placeholder="Name this environment"
          maxLength={55}
          value={name}
          onChange={(e) => type(e.target.value)}
        />
        <button className="primary" disabled={!name.trim()} onClick={record}>
          {p.saved.some((a) => a.name === name.trim())
            ? "Replace"
            : "Save environment"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="row wrap">
        <button
          onClick={() => open({ type: "manage", collection: "environments" })}
        >
          Manage environments
        </button>
        <button onClick={() => open({ type: "manage", collection: "photos" })}>
          Custom wallpapers
        </button>
      </div>
      {p.saved
        .filter((a) => !a.archived)
        .map((a) => (
          <div key={a.name} className="wall-row">
            <div>
              <strong>{a.name}</strong>
              <small>
                {sceneName(a.scene)}
                {a.files ? " with local media" : ""}
              </small>
            </div>
            <button onClick={() => recall(a)}>Use</button>
            <button
              onClick={() =>
                save(
                  (v) => removeRows(v, "environments", [a.name]),
                  "Moved to Trash",
                  true,
                )
              }
            >
              Remove
            </button>
          </div>
        ))}
    </div>
  );
}

export function Scene() {
  const { d, open, save, modal, notice, undo, reversible } = useApp(),
    p = d.wallpapers;
  const [tab, visit] = useState(
      ["Adjust", "Environments"].includes(modal?.text ?? "")
        ? modal!.text!
        : "Backdrops",
    ),
    [look, adjust] = useState(p.look);
  useEffect(() => {
    if (JSON.stringify(look) === JSON.stringify(p.look)) return;
    const timer = setTimeout(
      () =>
        void save((v) => {
          v.wallpapers.look = look;
        }),
      160,
    );
    return () => clearTimeout(timer);
  }, [look]);
  const commit = () => {
    if (JSON.stringify(look) !== JSON.stringify(p.look))
      void save((v) => {
        v.wallpapers.look = look;
      });
  };
  const close = () => {
    commit();
    open(null);
  };
  const { ref, shade } = useAppDialog(true, close);
  return (
    <>
      {shade}
      <dialog
        className="wall-dialog"
        aria-label="Wallpapers"
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <header>
          <h2>Backdrop Studio</h2>
          <Tabs
            label="Wallpaper settings"
            options={["Backdrops", "Adjust", "Environments"]}
            value={tab}
            pick={(k) => {
              commit();
              visit(k);
            }}
          />
          <button aria-label="Close" className="icon" onClick={close}>
            <X />
          </button>
        </header>
        {notice && (
          <div className="notice" role="status">
            {notice}{" "}
            {reversible && <button onClick={() => undo()}>Undo</button>}
          </div>
        )}
        {tab === "Backdrops" ? (
          <Gallery
            initial={
              seasons.find((s) => s === modal?.text) ??
              landscape(d.settings.scene)?.season
            }
            adjust={() => visit("Adjust")}
          />
        ) : tab === "Adjust" ? (
          <Tune look={look} adjust={adjust} />
        ) : (
          <Environments />
        )}
      </dialog>
    </>
  );
}
