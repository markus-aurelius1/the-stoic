import { createPortal } from "react-dom";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Heart, X, Headphones, ImagePlus } from "lucide-react";
import { useApp, useAppDialog, Check as Toggle, Tabs } from "./ui";
import { Backdrop, ImportImage } from "./Backdrop.tsx";
import { isScene } from "./snow.ts";
import { removeRows } from "./management";
import { background, environmentFiles } from "./store";
import { useEnvironmentAudio } from "./SoundStudio";
import { lookSchema, type Look, type Data } from "./model";
import { backdrops, nextBackdrop, sceneName, select } from "./wallpaper.ts";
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
function Surface({ look, motion }: { look: Look; motion: boolean }) {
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
      if (!motion || query.matches) player.pause();
      else void player.play().catch(() => {});
    }
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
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
            onError={() => fail(true)}
          />
        ) : (
          <img
            src={frame.url}
            style={style(look)}
            alt=""
            onError={() => fail(true)}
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
export function Environment() {
  const { d } = useApp(),
    s = d.settings;
  return (
    <div className="environment" aria-hidden>
      <Rotation />
      {isScene(s.scene) ? (
        <Backdrop scene={s.scene} />
      ) : (
        <Surface look={d.wallpapers.look} motion={s.motion} />
      )}
    </div>
  );
}

function Gallery() {
  const { d, save, open } = useApp(),
    p = d.wallpapers;
  const [error, fail] = useState(""),
    [filter, pick] = useState("All");
  const list =
    filter === "Recent"
      ? p.recent.filter(isScene)
      : backdrops.filter((id) => filter === "All" || p.liked.includes(id));
  return (
    <div className="wall-scroll">
      <div className="row wrap between">
        <Tabs
          label="Show backdrops"
          options={["All", "Favourites", "Recent"]}
          value={filter}
          pick={pick}
        />
        <label className="wall-import row">
          <ImagePlus size={17} />
          Import
          <ImportImage fail={fail} />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {!list.length && (
        <p>
          {filter === "Recent"
            ? "Choose a backdrop in All to see it here."
            : "Use the heart beside a backdrop in All to add it here."}
        </p>
      )}
      {list.map((id) => {
        const liked = p.liked.includes(id);
        return (
          <div key={id} className="wall-row">
            <button
              aria-pressed={d.settings.scene === id}
              onClick={async () => {
                if (
                  await save((v) => {
                    select(v, id);
                    v.wallpapers.rotation = "Off";
                  }, "Backdrop changed")
                )
                  open(null);
              }}
            >
              {sceneName(id)}
            </button>
            <button
              className="icon"
              aria-pressed={liked}
              aria-label={"Favourite " + sceneName(id)}
              onClick={() =>
                save((v) => {
                  v.wallpapers.liked = liked
                    ? p.liked.filter((k) => k !== id)
                    : [id, ...p.liked];
                })
              }
            >
              <Heart fill={liked ? "currentColor" : "none"} />
            </button>
          </div>
        );
      })}
      {d.photos.length > 0 && (
        <button onClick={() => open({ type: "manage", collection: "photos" })}>
          Manage your images
        </button>
      )}
    </div>
  );
}

function Tune({ look, adjust }: { look: Look; adjust: (l: Look) => void }) {
  const { d, set, save } = useApp(),
    s = d.settings,
    p = d.wallpapers;
  function change(update: Partial<Prefs>) {
    void save((v) => Object.assign(v.wallpapers, update));
  }
  return (
    <div className="wall-scroll wall-tune">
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
              change({ rotation: e.target.value as Prefs["rotation"] })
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
              {["All", "Favourites"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
        </div>
        {p.rotation !== "Off" &&
          p.pool === "Favourites" &&
          !p.liked.some(isScene) && <p>Add a favourite to start rotation.</p>}
      </div>
      {s.scene !== "custom" ? (
        <div>
          <h3>Picture</h3>
          <p>
            Import a picture or video in Backdrops to adjust its framing and
            colour.
          </p>
        </div>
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
            select(v, a.scene);
            if (files?.art) delete v.wallpapers.photo;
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
  const [tab, visit] = useState(modal?.text || "Backdrops"),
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
          <h2>Wallpapers</h2>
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
          <Gallery />
        ) : tab === "Adjust" ? (
          <Tune look={look} adjust={adjust} />
        ) : (
          <Environments />
        )}
      </dialog>
    </>
  );
}
