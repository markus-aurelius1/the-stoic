import {
  useEffect,
  useRef,
  useState,
  useLayoutEffect,
  useMemo,
  type CSSProperties,
} from "react";
import {
  Heart,
  Shuffle,
  X,
  Download,
  Check,
  Search,
  Maximize,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  HardDrive,
  Settings2,
  Headphones,
  Images,
  ArrowLeft,
} from "lucide-react";
import { useApp, useAppDialog, Check as Toggle } from "./ui";
import { Snowfall } from "./Snowfall";
import { removeRows } from "./management";
import { background, environmentFiles } from "./store";
import { scapes } from "./library";
import { useEnvironmentAudio } from "./SoundStudio";
import { lookSchema, type Look, type Data } from "./model";
import {
  type Wall,
  walls,
  resolve,
  groups,
  thumb,
  media,
  installed,
  pool,
  choose,
  download,
  cacheSize,
  clearRecent,
  useMedium,
  byId,
  desktop,
} from "./wallpaper";
import "./wallpapers.css";
export { sceneName } from "./wallpaper";

type Prefs = Data["wallpapers"];
function select(d: Data, id: string) {
  d.settings.scene = id;
  const p = d.wallpapers;
  if (id !== "custom")
    p.recent = [id, ...p.recent.filter((x) => x !== id)].slice(0, 32);
}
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
    let list = pool(p.pool, p.liked);
    if (p.rotation === "Time of day") {
      const tag = ["night", "morning", "day", "evening"][Number(period)];
      const matches = list.filter((w) => w.tags.split(" ").includes(tag));
      if (matches.length) list = matches;
    }
    let cancelled = false;
    void (async () => {
      if (!navigator.onLine && !desktop) {
        const kept = await installed().catch(() => new Set<string>());
        list = list.filter((w) => w.starter || kept.has(w.id));
      }
      const next = choose(list, resolve(d.settings.scene).id);
      if (next && !cancelled)
        void save((v) => select(v, next.id), undefined, { passive: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [period, p.rotation, !!modal]);
  return null;
}
type Frame = { url: string; video: boolean; scene?: Wall };
function Illustration({
  w,
  look,
  motion,
  url,
  snow = false,
}: {
  w: Wall;
  look: Look;
  motion: boolean;
  url: string;
  snow?: boolean;
}) {
  const fit = look.fit === "Fit" ? "min" : "max";
  const sizing: CSSProperties =
    look.fit === "Stretch"
      ? { width: "100%", height: "100%" }
      : { width: fit + "(100cqw, 177.777778cqh)", aspectRatio: "16/9" };
  return (
    <div className="wall-frame">
      <div
        className={
          "wall-art" +
          (motion ? " is-motion" : "") +
          (look.fit === "Fill" && look.x === 50
            ? w.x > 800
              ? " bias-right"
              : " bias-left"
            : "") +
          (look.fit === "Fill" && look.y === 50 ? " bias-bottom" : "")
        }
        data-wall={w.id}
        data-painted={w.painted ? "true" : undefined}
        style={
          {
            ...sizing,
            "--wall-horizontal": "-" + look.x + "%",
            "--wall-vertical": "-" + look.y + "%",
            left: look.x + "%",
            top: look.y + "%",
            translate: "-" + look.x + "% -" + look.y + "%",
            filter: style(look).filter,
          } as CSSProperties
        }
      >
        <img src={url} alt="" className="wall-base" />
        {motion &&
          ["twilight", "library", "kyoto", "cafe", "cabin"].includes(w.id) && (
            <div className={"wall-steam " + w.id}>
              <i />
              <i />
              <i />
            </div>
          )}
        {!w.painted && (
          <img
            className="wall-friend"
            src={"/walls/" + w.id + (motion ? "-live" : "-still") + ".svg"}
            alt=""
            style={{
              width: w.size * 20 + "%",
              height: (w.size * 280) / 9 + "%",
              left: (w.x - w.size * 160) / 16 + "%",
              top: (w.y - w.size * 260) / 9 + "%",
            }}
          />
        )}
        {motion && w.effect === "snow" && !snow && <Snowfall active dark />}
        {motion && w.effect !== "snow" && (
          <div className={"wall-effect " + w.effect + " " + w.id}>
            {Array.from(
              {
                length:
                  w.effect === "rain" ? 115 : w.effect === "lantern" ? 12 : 41,
              },
              (_, i) => (
                <i
                  key={i}
                  style={{
                    left: ((i * 37.71 + 7) % 100) + "%",
                    top: ((i * 23.8 + 5) % 100) + "%",
                    animationDelay: -i * 0.83 + "s",
                    animationDuration:
                      (w.effect === "rain"
                        ? 0.74 + (i % 6) * 0.06
                        : w.effect === "lantern"
                          ? 24 + i
                          : w.effect === "stars"
                            ? 3 + (i % 5)
                            : 7 + (i % 8)) + "s",
                  }}
                />
              ),
            )}
            {w.effect === "stars" && <b />}
          </div>
        )}
      </div>
    </div>
  );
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
  id,
  look,
  motion = false,
  preview = false,
  snow = false,
  onReady,
}: {
  id: string;
  look: Look;
  motion?: boolean;
  preview?: boolean;
  snow?: boolean;
  onReady?: (id: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null),
    [frames, show] = useState<Frame[]>([]),
    [revision, refresh] = useState(0),
    [error, fail] = useState(false);
  const urls = useRef(new Set<string>()),
    wall = resolve(id);
  useEffect(() => {
    const change = () => refresh((v) => v + 1);
    window.addEventListener("new-scene", change);
    return () => {
      window.removeEventListener("new-scene", change);
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);
  useEffect(() => {
    for (const url of urls.current)
      if (!frames.some((f) => f.url === url)) {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }
    if (frames.length > 1) {
      const timer = setTimeout(() => show((f) => f.slice(-1)), 590);
      return () => clearTimeout(timer);
    }
  }, [frames]);
  useLayoutEffect(() => {
    let last = "",
      timer = 0,
      request: AbortController | undefined;
    const box = root.current!;
    fail(false);
    function update() {
      const mid =
        !preview && useMedium(wall, box.clientWidth, box.clientHeight, look);
      const key = id === "custom" ? "custom" : mid ? "medium" : "full";
      if (last === key) return;
      last = key;
      request?.abort();
      request = new AbortController();
      const signal = request.signal;
      async function load(fallback = false) {
        const file = fallback
          ? await media(walls[0], false, signal, false)
          : id === "custom"
            ? await background()
            : await media(wall, mid, signal, !preview);
        if (signal.aborted) return;
        if (!file) throw Error("Missing file");
        const url = URL.createObjectURL(file),
          video = file.type.startsWith("video/");
        try {
          if (!video) {
            const img = new Image();
            img.src = url;
            const target = fallback ? walls[0] : wall;
            const actor = new Image();
            if (id !== "custom" && !target.painted)
              actor.src =
                "/walls/" + target.id + (motion ? "-live" : "-still") + ".svg";
            await Promise.all([
              img.decode(),
              actor.src ? actor.decode() : null,
            ]);
          } else
            await new Promise<void>((ok, no) => {
              const v = document.createElement("video");
              v.muted = true;
              v.onloadeddata = () => ok();
              v.onerror = no;
              v.src = url;
            });
        } catch (e) {
          URL.revokeObjectURL(url);
          throw e;
        }
        if (signal.aborted) {
          URL.revokeObjectURL(url);
          return;
        }
        urls.current.add(url);
        show((f) => [
          ...f.slice(-1),
          {
            url,
            video,
            scene: fallback ? walls[0] : id === "custom" ? undefined : wall,
          },
        ]);
        if (!fallback) {
          fail(false);
          onReady?.(id);
        }
      }
      load().catch(() => {
        if (signal.aborted) return;
        fail(true);
        if (!preview && !box.querySelector("img,video"))
          void load(true).catch(() => {});
      });
    }
    function resized() {
      clearTimeout(timer);
      timer = window.setTimeout(update, 150);
    }
    const observer = new ResizeObserver(resized);
    observer.observe(box);
    document.addEventListener("fullscreenchange", resized);
    update();
    return () => {
      clearTimeout(timer);
      request?.abort();
      observer.disconnect();
      document.removeEventListener("fullscreenchange", resized);
    };
  }, [id, revision, look.fit, preview]);
  return (
    <div ref={root} className="wall-surface">
      {frames.map((f) =>
        f.scene ? (
          <Illustration
            key={f.url}
            w={f.scene}
            url={f.url}
            motion={motion}
            look={look}
            snow={snow}
          />
        ) : f.video ? (
          <video
            key={f.url}
            src={f.url}
            style={style(look)}
            muted
            loop
            playsInline
            autoPlay={
              motion && !matchMedia("(prefers-reduced-motion: reduce)").matches
            }
            ref={(v) => {
              if (v && !motion) v.pause();
              else if (
                v &&
                motion &&
                v.paused &&
                !matchMedia("(prefers-reduced-motion: reduce)").matches
              )
                void v.play().catch(() => {});
            }}
          />
        ) : (
          <img key={f.url} src={f.url} style={style(look)} alt="" />
        ),
      )}
      <div className="wall-tint" style={{ opacity: look.dim / 100 }} />
      {error && (
        <span role="status">
          Wallpaper unavailable. Check the pack or choose an offline scene.
        </span>
      )}
    </div>
  );
}
export function Environment({ embedded = false }: { embedded?: boolean }) {
  const { d } = useApp(),
    s = d.settings,
    w = resolve(s.scene),
    look = d.wallpapers.look;
  useEffect(() => {
    if (embedded) return;
    const app = document.querySelector<HTMLElement>(".app")!;
    if (look.accent && s.scene !== "custom")
      app.style.setProperty("--wall-hue", String(w.hue));
    return () => {
      app.style.removeProperty("--wall-hue");
    };
  }, [w, look.accent, s.scene, embedded]);
  return (
    <div aria-hidden className={"environment " + (embedded ? "embedded " : "")}>
      {!embedded && <Rotation />}
      <Surface
        id={s.scene}
        look={look}
        motion={s.motion}
        snow={d.wallpapers.snow}
      />
    </div>
  );
}
const mb = (n: number) => (n / 1e6).toFixed(1) + " MB";
function Credits({ w }: { w: Wall }) {
  return (
    <div className="wall-credits">
      <strong>{w.name}</strong>
      <span>
        {w.w} × {w.h} · {mb(w.bytes)} · {w.creator}
      </span>
      <span>{w.license} · Animated illustration</span>
    </div>
  );
}
function Grid({
  items,
  current,
  preview,
  stored,
}: {
  items: Wall[];
  current: string;
  preview: (w: Wall) => void;
  stored: Set<string>;
}) {
  const { d, save } = useApp(),
    ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState({ width: 900, height: 600, top: 0 });
  useLayoutEffect(() => {
    const box = ref.current!;
    const measure = () =>
      resize({
        width: Math.max(1, box.clientWidth - 10),
        height: box.clientHeight,
        top: box.scrollTop,
      });
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    box.addEventListener("scroll", measure);
    return () => {
      observer.disconnect();
      box.removeEventListener("scroll", measure);
    };
  }, []);
  const cols = Math.max(1, Math.floor((size.width + 16) / 266)),
    width = (size.width + 16) / cols - 16,
    row = (width * 9) / 16 + 61;
  const first = Math.max(0, Math.floor(size.top / row) - 1) * cols,
    end = Math.ceil((size.top + size.height) / row + 1) * cols;
  return (
    <div className="wall-scroll" ref={ref}>
      {!items.length && (
        <p>No matches here. Try another collection or search.</p>
      )}
      <div
        style={{
          height: Math.ceil(items.length / cols) * row,
          position: "relative",
        }}
      >
        {items.slice(first, end).map((w, i) => {
          const liked = d.wallpapers.liked.includes(w.id),
            active = current === w.id;
          return (
            <div
              className="wall-card"
              key={w.id}
              style={{
                width,
                left: (i % cols) * (width + 16),
                top: Math.floor((first + i) / cols) * row,
              }}
            >
              <button
                className="wall-open"
                aria-label={"Preview " + w.name}
                aria-pressed={active}
                onClick={() => preview(w)}
              >
                <img loading="lazy" src={thumb(w)} alt="" />
                <span>
                  {active && <Check size={15} />}
                  <strong>{w.name}</strong>
                  {(desktop || w.starter || stored.has(w.id)) && (
                    <HardDrive size={15} aria-label="Offline" />
                  )}
                </span>
              </button>
              <button
                className="wall-like"
                aria-label={"Favourite " + w.name}
                aria-pressed={liked}
                onClick={() =>
                  save((v) => {
                    v.wallpapers.liked = liked
                      ? v.wallpapers.liked.filter((id) => id !== w.id)
                      : [w.id, ...v.wallpapers.liked];
                  })
                }
              >
                <Heart fill={liked ? "currentColor" : "none"} size={17} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function Packs({
  stored,
  refresh,
}: {
  stored: Set<string>;
  refresh: () => void;
}) {
  const [busy, progress] = useState(""),
    [note, message] = useState(""),
    [temp, size] = useState(0);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    cacheSize()
      .then(size)
      .catch(() => {});
    return () => abort.current?.abort();
  }, [stored]);
  async function run(list: Wall[], remove: boolean) {
    const controller = new AbortController();
    abort.current = controller;
    message("");
    try {
      for (const [i, w] of list.entries()) {
        progress(
          (remove ? "Removing " : "Downloading ") +
            (i + 1) +
            " of " +
            list.length +
            " · " +
            w.name,
        );
        await download(w, remove, controller.signal);
      }
      message(
        remove ? "Removed from offline storage." : "Collection ready offline.",
      );
    } catch {
      message(
        controller.signal.aborted
          ? "Stopped. Completed downloads are saved."
          : "Download interrupted. Check the pack source and storage, then resume.",
      );
    } finally {
      progress("");
      refresh();
    }
  }
  const bytes = (a: Wall[]) => a.reduce((s, w) => s + w.bytes, 0);
  return (
    <div className="wall-scroll wall-packs">
      {desktop ? (
        <>
          <h3>
            All {walls.length} scenes included · {mb(bytes(walls))}
          </h3>
          <p>
            The full collection is packaged with the Windows app and works
            offline.
          </p>
        </>
      ) : (
        <>
          {" "}
          <h3>
            Offline storage · {mb(bytes(walls.filter((w) => stored.has(w.id))))}
          </h3>
          <p>
            {walls.filter((w) => w.starter).length} starter wallpapers are
            included. Download additional originals for offline use. Removing a
            pack keeps your preferences.
          </p>
          <div className="wall-pack">
            <span>Recent cache · {mb(temp)}</span>
            <button onClick={() => clearRecent().then(() => size(0))}>
              Clear cache
            </button>
          </div>
          <div className="wall-job" role="status">
            {busy || note}
            {busy && (
              <button onClick={() => abort.current?.abort()}>Cancel</button>
            )}
          </div>
          {groups.map((g, i) => {
            const list = walls.filter((w) => w.group === i && !w.starter),
              saved = list.filter((w) => stored.has(w.id)),
              needed = list.filter((w) => !stored.has(w.id));
            return list.length ? (
              <div className="wall-pack" key={g}>
                <img alt="" src={thumb(list[0])} />
                <div>
                  <strong>{g}</strong>
                  <small>
                    {saved.length} / {list.length} saved · {mb(bytes(list))}
                  </small>
                </div>
                {!!saved.length && (
                  <button disabled={!!busy} onClick={() => run(saved, true)}>
                    Remove
                  </button>
                )}
                {!!needed.length && (
                  <button disabled={!!busy} onClick={() => run(needed, false)}>
                    <Download size={16} />
                    {saved.length ? "Resume" : "Download"}
                  </button>
                )}
              </div>
            ) : null;
          })}
        </>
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
        <div className="wall-sample">
          <Surface
            id={s.scene}
            look={look}
            motion={s.motion}
            snow={d.wallpapers.snow}
          />
        </div>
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
            name="Reflections"
            value={s.quotes}
            on={(quotes) => set({ quotes })}
          />
          <Toggle
            name="Bird companion"
            value={s.companion}
            on={(companion) => set({ companion })}
          />
          <Toggle
            name="Match accents"
            value={look.accent}
            on={(accent) => adjust({ ...look, accent })}
          />
          <Toggle
            name="Snowfall"
            value={p.snow}
            on={(snow) => change({ snow })}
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
              {["All", "Favourites", ...groups].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          )}
        </div>
        {p.rotation !== "Off" && p.pool === "Favourites" && !p.liked.length && (
          <p>Add a favourite to start rotation.</p>
        )}
      </div>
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
    <div className="wall-scroll wall-packs">
      <h3>My environments</h3>
      <p>
        Choose a wallpaper and mix sounds in Sound Studio. Save the picture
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
          <div key={a.name} className="wall-pack">
            {a.scene !== "custom" && (
              <img alt="" src={thumb(resolve(a.scene))} />
            )}
            <div>
              <strong>{a.name}</strong>
              <small>
                {a.scene === "custom" ? "My background" : resolve(a.scene).name}
                {a.files ? " · Local media" : ""}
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
      <h3>Ready to play</h3>
      {scapes.map((a) => {
        const w = walls.find((w) => w.sound === a.id)!;
        return (
          <div className="wall-pack" key={a.id}>
            <img src={thumb(w)} alt="" />
            <div>
              <strong>{a.name}</strong>
              <small>
                {w.name} · {Object.keys(a.levels).join(" · ")}
                {a.id === "kyoto"
                  ? " · Jazz Hop Café (online)"
                  : a.id === "midnight"
                    ? " · Piano"
                    : ""}
              </small>
            </div>
            <button
              onClick={() => {
                audio.restore(
                  {
                    levels: a.levels,
                    master: audio.snapshot.master,
                    musicVolume: 0.32,
                    music:
                      a.id === "kyoto"
                        ? a.pair
                        : a.id === "midnight"
                          ? "piano"
                          : "",
                  },
                  a.name,
                );
                void save((v) => select(v, w.id));
                open(null);
              }}
            >
              Play scene
            </button>
          </div>
        );
      })}
    </div>
  );
}
export function Scene() {
  const { d, open, save, modal, notice, undo, reversible } = useApp(),
    s = d.settings,
    p = d.wallpapers;
  const [tab, visit] = useState(modal?.text || "Gallery"),
    [section, filter] = useState("All"),
    [search, query] = useState(""),
    [stored, local] = useState(new Set<string>()),
    [preview, view] = useState<Wall>(),
    [ready, loaded] = useState(""),
    [note, message] = useState(""),
    [look, adjust] = useState(p.look);
  const refresh = () => {
    installed()
      .then(local)
      .catch(() => {});
  };
  useEffect(refresh, []);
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
    if (preview) {
      view(undefined);
      return;
    }
    commit();
    open(null);
  };
  const { ref, shade } = useAppDialog(true, close);
  const items = useMemo(() => {
    const list =
      section === "Recent"
        ? p.recent.map((k) => byId.get(k)).filter((w): w is Wall => !!w)
        : pool(section, p.liked);
    return list.filter((w) =>
      search
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((q) =>
          (w.tags + " " + w.name + " " + groups[w.group])
            .toLowerCase()
            .includes(q),
        ),
    );
  }, [section, p.liked, p.recent, search]);
  const active = s.scene === "custom" ? "custom" : resolve(s.scene).id;
  function inspect(w: Wall) {
    if (preview !== w) loaded("");
    view(w);
  }
  function next(n: number) {
    if (preview && items.length)
      inspect(
        items[(items.indexOf(preview) + n + items.length) % items.length],
      );
  }
  async function apply(w: Wall) {
    if (
      await save((v) => {
        select(v, w.id);
        v.wallpapers.look = look;
      })
    )
      open(null);
  }
  return (
    <>
      {shade}
      <dialog
        className={"wall-dialog" + (preview ? " wall-preview" : "")}
        aria-label="Wallpapers"
        ref={ref}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onKeyDown={(e) => {
          if (!preview) return;
          if (e.key === "ArrowLeft") next(-1);
          if (e.key === "ArrowRight") next(1);
        }}
      >
        {notice && (
          <div className="notice">
            {notice}{" "}
            {reversible && <button onClick={() => undo()}>Undo</button>}
          </div>
        )}
        {preview ? (
          <div className="wall-stage">
            <Surface
              id={preview.id}
              preview
              motion={s.motion}
              look={look}
              onReady={loaded}
            />
            <div className="wall-top">
              <button onClick={close}>
                <ArrowLeft /> Back
              </button>
              <button
                aria-label="Fullscreen preview"
                onClick={() => {
                  if (document.fullscreenElement)
                    void document.exitFullscreen();
                  else
                    void document.documentElement
                      .requestFullscreen()
                      .catch(() => {});
                }}
              >
                <Maximize />
              </button>
            </div>
            {items.length > 1 && (
              <div className="wall-arrows">
                <button
                  aria-label="Previous wallpaper"
                  onClick={() => next(-1)}
                >
                  <ChevronLeft />
                </button>
                <button aria-label="Next wallpaper" onClick={() => next(1)}>
                  <ChevronRight />
                </button>
              </div>
            )}
            <div className="wall-bottom">
              <Credits w={preview} />
              <button
                disabled={ready !== preview.id}
                onClick={() => apply(preview)}
              >
                <Check /> Apply wallpaper
              </button>
            </div>
          </div>
        ) : (
          <>
            <header>
              <h2>Wallpapers</h2>
              <nav>
                {(
                  [
                    ["Gallery", Images],
                    ["Adjust", Settings2],
                    ["Environments", Headphones],
                    ["Offline", HardDrive],
                  ] as const
                ).map(([k, Icon]) => (
                  <button
                    key={k}
                    aria-pressed={tab === k}
                    onClick={() => {
                      commit();
                      visit(k);
                    }}
                  >
                    <Icon />
                    {k}
                  </button>
                ))}
              </nav>
              <button aria-label="Close" className="icon" onClick={close}>
                <X />
              </button>
            </header>
            {tab === "Gallery" ? (
              <>
                <div className="wall-tools">
                  <label>
                    <Search size={17} />
                    <input
                      aria-label="Search wallpapers"
                      placeholder="Search moods, colours, places…"
                      value={search}
                      onChange={(e) => query(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={!items.length}
                    onClick={() => inspect(choose(items, active))}
                  >
                    <Shuffle />
                    Surprise me
                  </button>
                  <label className="wall-import">
                    <ImagePlus size={17} />
                    Import
                    <input
                      type="file"
                      accept="image/*,video/*"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          if (f.type.startsWith("image/"))
                            (await createImageBitmap(f)).close();
                          if (!/^(image|video)\//.test(f.type)) throw Error();
                          const id = crypto.randomUUID();
                          if (
                            await save(
                              (v) => {
                                v.photos.push({ id, name: f.name, files: id });
                                v.wallpapers.photo = id;
                                select(v, "custom");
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
                          )
                            open(null);
                        } catch {
                          message(
                            "Unable to open this file. Try a different image.",
                          );
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="wall-tags">
                  {["All", "Favourites", "Recent", ...groups].map((k) => (
                    <button
                      key={k}
                      aria-pressed={section === k}
                      onClick={() => filter(k)}
                    >
                      {k === "Favourites" && <Heart />}
                      {k === "All" ? "All · " + walls.length : k}
                    </button>
                  ))}
                </div>
                {note && <p role="alert">{note}</p>}
                <Grid
                  items={items}
                  key={section + search}
                  current={active}
                  preview={inspect}
                  stored={stored}
                />
              </>
            ) : tab === "Adjust" ? (
              <Tune look={look} adjust={adjust} />
            ) : tab === "Offline" ? (
              <Packs stored={stored} refresh={refresh} />
            ) : (
              <Environments />
            )}
          </>
        )}
      </dialog>
    </>
  );
}
