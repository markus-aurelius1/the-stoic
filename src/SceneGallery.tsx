import { useState, useRef, useEffect } from "react";
import {
  Heart,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Eye,
  Headphones,
  Check,
  SlidersHorizontal,
  CloudRain,
  Sun,
  Snowflake,
  Flower2,
  Leaf,
} from "lucide-react";
import { ImportImage, useClassicTiles } from "./Backdrop.tsx";
import {
  artURL,
  landscape,
  landscapes,
  lights,
  moods,
  seasonOf,
  seasons,
  type Season,
} from "./seasons";
import { backdrops, sceneName, select } from "./wallpaper";
import { useApp, Tabs } from "./ui";
import { isScene } from "./snow";
import { environmentFiles } from "./store";
import { Vista } from "./Landscape";
import { useEnvironmentAudio } from "./SoundStudio";
import { scapes } from "./library";

const icons = [Snowflake, Flower2, Sun, CloudRain, Leaf];

function LocalThumb({ file }: { file: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [src, set] = useState("");
  useEffect(() => {
    let url = "",
      active = true;
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      watch.disconnect();
      void environmentFiles(file)
        .then((f) => {
          if (active && f?.art?.type.startsWith("image/")) {
            url = URL.createObjectURL(f.art);
            set(url);
          }
        })
        .catch(() => {});
    });
    watch.observe(ref.current!);
    return () => {
      active = false;
      watch.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);
  return (
    <span className="local-thumb" ref={ref}>
      {src ? <img alt="" src={src} /> : <ImagePlus />}
    </span>
  );
}

export function Gallery({
  initial,
  adjust,
}: {
  initial?: Season;
  adjust: () => void;
}) {
  const { d, save, open } = useApp(),
    p = d.wallpapers;
  const audio = useEnvironmentAudio();
  const [season, setSeason] = useState<Season | undefined>(initial);
  const [filter, pick] = useState("All"),
    [error, fail] = useState(""),
    [kind, place] = useState("All settings"),
    [hour, when] = useState("Any time");
  const [advanced, expand] = useState(false);
  const files = d.photos.filter((x) => !x.archived);
  const local = (key: string) => files.find((x) => "import:" + x.id === key);
  const active =
    d.settings.scene === "custom" && p.photo
      ? "import:" + p.photo
      : d.settings.scene;
  const [hover, point] = useState("");
  const [preview, show] = useState("");
  useEffect(() => {
    const id = setTimeout(() => show(hover), 140);
    return () => clearTimeout(id);
  }, [hover]);
  const base =
    filter === "Recent"
      ? p.recent
      : filter === "Favourites"
        ? p.liked
        : filter === "Imports"
          ? files.map((x) => "import:" + x.id)
          : [...landscapes.map((s) => s.id), ...backdrops];
  const list = base.filter((id) => {
    const art = landscape(id);
    if (!art && !isScene(id) && !local(id)) return false;
    return (
      (!season || seasonOf(id) === season) &&
      (kind === "All settings" || kind === (art?.kind ?? "Minimal")) &&
      (hour === "Any time" || art?.hour === hour)
    );
  });
  const grid = useClassicTiles(list.join("|"));
  const selected =
    landscape(preview && list.includes(preview) ? preview : "") ??
    landscape(list.includes(active) ? active : "") ??
    list.map(landscape).find(Boolean);
  const previews = list.filter((id) => !!landscape(id));
  function step(delta: number) {
    if (!selected || !previews.length) return;
    const id =
      previews[
        (previews.indexOf(selected.id) + delta + previews.length) %
          previews.length
      ];
    point(id);
    show(id);
  }
  const mix =
    selected &&
    scapes.find((x) => x.id === selected.season.toLowerCase() + "-air");
  function reset() {
    place("All settings");
    when("Any time");
    point("");
    show("");
  }
  async function apply(id: string) {
    const item = local(id);
    const art = item
      ? (await environmentFiles(item.files).catch(() => undefined))?.art
      : undefined;
    if (item && !art)
      return fail("This import is missing. Choose another file.");
    if (
      await save(
        (v) => {
          if (item) v.wallpapers.photo = item.id;
          select(v, item ? "custom" : id);
          v.wallpapers.rotation = "Off";
        },
        "Backdrop changed",
        art ? { backup: true, media: [["scene", art]] } : false,
      )
    )
      open(null);
  }
  return (
    <div className="wall-scroll collection">
      <div className="season-menu" role="group" aria-label="Season">
        <button
          aria-pressed={!season}
          onClick={() => {
            setSeason(undefined);
            reset();
          }}
        >
          All seasons
        </button>
        {seasons.map((s, i) => {
          const Icon = icons[i];
          return (
            <button
              key={s}
              aria-pressed={s === season}
              onClick={() => {
                setSeason(s);
                pick("All");
                reset();
              }}
            >
              <Icon />
              {s}
            </button>
          );
        })}
      </div>
      {selected && (
        <div
          className="scene-feature"
          style={{
            backgroundImage: "url(" + artURL(selected, true) + ")",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <Vista
            scene={selected}
            key={selected.id}
            air={p.atmosphere}
            preview
          />
          <div className="feature-caption">
            <span>
              {selected.season} · {moods[seasons.indexOf(selected.season)]}
            </span>
            <h3 aria-live="polite">{selected.name}</h3>
            <div className="row wrap">
              {selected.id !== active ? (
                <button onClick={() => apply(selected.id)}>Use backdrop</button>
              ) : (
                <button onClick={adjust}>
                  <SlidersHorizontal /> Adjust scene
                </button>
              )}
              {mix && (
                <button
                  title={Object.keys(mix.levels).join(", ")}
                  aria-label={
                    "Play " +
                    mix.name.split(" · ")[1] +
                    " (" +
                    selected.season +
                    ")"
                  }
                  onClick={() => audio.playSeason(mix.id)}
                >
                  <Headphones />
                  Play {mix.name.split(" · ")[1]}
                </button>
              )}
            </div>
          </div>
          {previews.length > 1 && (
            <div className="scene-browse">
              <button
                aria-label="Previous landscape"
                data-tip="Previous landscape"
                onClick={() => step(-1)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Next landscape"
                data-tip="Next landscape"
                onClick={() => step(1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      )}
      <div className="row wrap between wall-tools">
        <Tabs
          label="Show backdrops"
          options={["All", "Favourites", "Recent", "Imports"]}
          value={filter}
          pick={(f) => {
            pick(f);
            reset();
            if (f !== "All") setSeason(undefined);
          }}
        />
        <div className="row">
          {filter !== "Imports" && (
            <button
              aria-expanded={advanced}
              onClick={() => {
                expand(!advanced);
                reset();
              }}
            >
              <SlidersHorizontal />
              Filters
            </button>
          )}
          <label className="wall-import row">
            <ImagePlus size={17} />
            Import
            <ImportImage fail={fail} />
          </label>
        </div>
      </div>
      {filter !== "Imports" && advanced && (
        <div className="row wrap gallery-filters">
          <select
            value={kind}
            aria-label="Environment type"
            onChange={(e) => place(e.target.value)}
          >
            {["All settings", ...new Set(landscapes.map((a) => a.kind))].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
          <select
            value={hour}
            aria-label="Time of day"
            onChange={(e) => when(e.target.value)}
          >
            {["Any time", ...lights.slice(1)].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button onClick={reset}>Clear filters</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!list.length && (
        <p>
          {filter === "Imports"
            ? "Import an image or video from this device."
            : filter === "Recent"
              ? "Applied backdrops appear here."
              : filter === "Favourites"
                ? "Use the heart on a backdrop to save it here."
                : "No matching scenes. Try another time or setting."}
        </p>
      )}
      <div className="scene-tiles" ref={grid}>
        {list.map((id) => {
          const art = landscape(id),
            file = local(id),
            name = file?.name ?? sceneName(id),
            liked = p.liked.includes(id);
          return (
            <div className="scene-tile" key={id}>
              <button
                className="scene-choice"
                aria-label={name}
                onPointerEnter={(e) => {
                  if (art && e.pointerType === "mouse") point(id);
                }}
                onFocus={() => {
                  if (art) point(id);
                }}
                onClick={() => apply(id)}
                aria-pressed={active === id}
              >
                {art ? (
                  <img loading="lazy" alt="" src={artURL(art, true)} />
                ) : file ? (
                  <LocalThumb file={file.files} />
                ) : (
                  <canvas data-scene={id} aria-hidden />
                )}
                <span>
                  {active === id && <Check size={14} />}
                  {name}
                </span>
              </button>
              {art && (
                <button
                  className="tile-icon peek"
                  data-tip="Preview"
                  aria-label={"Preview " + name}
                  onClick={() => {
                    point(id);
                    show(id);
                    grid.current?.closest(".wall-scroll")?.scrollTo({ top: 0 });
                  }}
                >
                  <Eye />
                </button>
              )}
              <button
                className="tile-icon heart"
                data-tip={liked ? "Remove from favourites" : "Favourite"}
                aria-pressed={liked}
                aria-label={"Favourite " + name}
                onClick={() =>
                  void save((v) => {
                    v.wallpapers.liked = liked
                      ? v.wallpapers.liked.filter((x) => x !== id)
                      : [id, ...v.wallpapers.liked];
                  })
                }
              >
                <Heart fill={liked ? "currentColor" : "none"} />
              </button>
            </div>
          );
        })}
      </div>
      {d.photos.length > 0 && (
        <button onClick={() => open({ type: "manage", collection: "photos" })}>
          Manage your images
        </button>
      )}
    </div>
  );
}
