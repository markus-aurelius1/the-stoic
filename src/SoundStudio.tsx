import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ExternalLink,
  Heart,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Settings2,
  SlidersHorizontal,
  Bookmark,
  Radio,
  Bell,
  Watch,
  Headphones,
  Layers,
  Trash2,
  Plus,
  SkipForward,
  SkipBack,
  FolderOpen,
  Download,
  Check,
  X,
  RotateCcw,
  Mountain,
  LibraryBig,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  Wind,
  Trees,
  AudioLines,
  Waves,
  Flame,
  Coffee,
  Pencil,
  BookOpen,
  Blinds,
  Bug,
  Disc3,
  Music2,
  LoaderCircle,
  Timer,
} from "lucide-react";
import { useApp, Dialog, Icon, FloatingRadio } from "./ui";
import {
  followTimer,
  tickVolume,
  unlock,
  mix,
  chime,
  stopLayers,
} from "./sound";
import {
  scapes,
  sounds,
  groups,
  stations,
  customStation,
  packs,
  downloaded,
  readTrack,
  removePack,
  type Levels,
  type Station,
} from "./library";
import { usePlaylist, playlistItems } from "./usePlaylist";
import { Youtube, useMusic, collection } from "./radio";
import { movements, type Data } from "./model";
import "./sound-studio.css";

type Prefs = Data["studio"];
type LayerStatus = "loading" | "ready" | "error";
const tabs = ["Ambience", "Radio", "Your music", "Ticking", "Alarm"] as const;
type Tab = (typeof tabs)[number] | "Settings" | "Mixer" | "Saved";
type AudioScene = Pick<
  Data["wallpapers"]["saved"][number],
  "levels" | "master" | "music" | "musicVolume"
>;
export const useEnvironmentAudio = () => useContext(statusContext);
const statusContext = createContext({
  ambience: "",
  station: "",
  stopAmbience: () => {},
  setMaster: (_value: number) => {},
  active: false,
  playing: false,
  toggle: () => {},
  snapshot: {} as AudioScene,
  localSong: undefined as File | undefined,
  restore: (_v: AudioScene, _name: string, _file?: File) => {},
});
export function SoundControls() {
  const { active, playing, toggle } = useContext(statusContext);
  return active ? (
    <Icon
      label={playing ? "Pause audio" : "Resume audio"}
      i={playing ? Pause : Play}
      act={toggle}
    />
  ) : null;
}
function Ticking() {
  const { d, save } = useApp(),
    tick = d.studio.tick;
  return (
    <div className="tick-controls">
      <div role="group" aria-label="Movement" className="movements">
        {movements.map((kind) => (
          <button
            key={kind}
            aria-pressed={tick.kind === kind}
            onClick={() => {
              if (kind !== "Off") unlock();
              void save((v) => {
                v.studio.tick.kind = kind;
              }, "Ticking changed");
            }}
          >
            {kind}
          </button>
        ))}
      </div>
      <label>
        Ticking volume
        <Range
          name="Ticking"
          value={tick.volume}
          on={(value) =>
            void save(
              (v) => {
                v.studio.tick.volume = value;
              },
              undefined,
              { group: "volume:tick" },
            )
          }
        />
      </label>
      <label>
        <input
          type="checkbox"
          checked={tick.breaks}
          onChange={(e) => {
            const checked = e.target.checked;
            void save((v) => {
              v.studio.tick.breaks = checked;
            }, "Break ticking changed");
          }}
        />
        Also tick during breaks
      </label>
    </div>
  );
}
export function SoundPanel() {
  const { open } = useApp(),
    { snapshot, ambience, station, stopAmbience, setMaster } =
      useEnvironmentAudio();
  return (
    <div className="quick-sound">
      <label>
        Master volume
        <Range name="Master" value={snapshot.master} on={setMaster} />
      </label>
      <div className="row between">
        <span>Ambience{ambience ? ", " + ambience : " off"}</span>
        {ambience ? (
          <button onClick={stopAmbience}>Stop ambience</button>
        ) : (
          <button onClick={() => open({ type: "sounds", text: "Mixer" })}>
            Add a sound
          </button>
        )}
      </div>
      <h3>Ticking</h3>
      <Ticking />
      <div className="row between wrap">
        <button onClick={() => open({ type: "sounds", text: "Radio" })}>
          Radio{station ? ", " + station : ""}
        </button>
        <SoundControls />
        <button onClick={() => open({ type: "sounds" })}>
          Open Sound Studio
        </button>
      </div>
    </div>
  );
}
const labels: Record<string, string> = {
  Pages: "Page turning",
  Birds: "Birdsong",
  Ocean: "Ocean waves",
  Forest: "Forest breeze",
  Writing: "Pencil writing",
  Wind: "Wind in trees",
};
const label = (n: string) => labels[n] || n;
function Glyph({ name }: { name: string }) {
  const lines: Record<string, string> = {
    "Window rain":
      "M4 3h16v17H4z M12 3v17M4 11h16M2 21h20M9 6 7 8m10-1-1 1m-7 6-1 1m10-1-2 2",
    River:
      "M2 6l4-4 4 4 4-3 6 4M12 6c7 6-12 3-6 8s-1 5-4 7M15 6c9 6-9 6-2 9s8 3 9 6",
    Waterfall:
      "M2 5h10c4 0 5 2 5 6v5M2 9h5v7M10 9v5m4-4v3m-3 5v-1M2 20q2-3 5-1t5 0 5 0 5 0",
    Crickets:
      "M8 9Q2 8 3 3q6 0 7 6m3 1q2-6 7-6 0 6-6 7M4 13q2-5 11-1l5 3-8 1-8-3M15 14l3 7m-8-6-4 5m-1-8L2 9m3 2V7",
  };
  if (lines[name])
    return (
      <svg
        aria-hidden
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={lines[name]} />
      </svg>
    );
  const i = sounds.indexOf(name);
  const Shape = [
    CloudDrizzle,
    CloudRain,
    Blinds,
    CloudLightning,
    Wind,
    Trees,
    AudioLines,
    Waves,
    Mountain,
    Waves,
    Bug,
    Flame,
    LibraryBig,
    Coffee,
    Pencil,
    BookOpen,
  ][i];
  if (i < 16) return <Shape size={21} />;
  const paths = [
    [4, 11, 6, 16, 10, 7, 14, 5, 12],
    [5, 8, 13, 18, 14, 8, 6, 3, 4],
    [15, 18, 14, 11, 8, 6, 5, 4, 2],
    [2, 4, 7, 14, 19, 14, 7, 4, 2],
  ];
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      {paths[i - 16].map((h, j) => (
        <path
          key={j}
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          d={"M" + (2 + j * 2.5) + " " + (12 - h / 2) + "v" + h}
        />
      ))}
    </svg>
  );
}
function Range({
  name,
  value,
  on,
}: {
  name: string;
  value: number;
  on: (n: number) => void;
}) {
  return (
    <input
      type="range"
      aria-label={name + " volume"}
      value={Math.round(value * 100)}
      min={0}
      max={100}
      onChange={(e) => on(+e.target.value / 100)}
      style={{ backgroundSize: Math.round(value * 100) + "% 100%" }}
    />
  );
}
function Fave({ id, name }: { id: string; name: string }) {
  const { d, save } = useApp(),
    on = d.studio.favourites.includes(id);
  return (
    <button
      className="heart icon"
      aria-label={"Favourite " + name}
      aria-pressed={on}
      onClick={() =>
        save((v) => {
          const a = v.studio.favourites;
          v.studio.favourites = a.includes(id)
            ? a.filter((x) => x !== id)
            : [id, ...a];
        })
      }
    >
      <Heart fill={on ? "currentColor" : "none"} />
    </button>
  );
}
function normalise(levels: Levels) {
  const out: Levels = {};
  for (const [key, n] of Object.entries(levels)) {
    const name = key === "Rain" ? "Light rain" : key;
    if (sounds.includes(name) && n) out[name] = n;
  }
  return out;
}
import { removeRows } from "./management";
export function SoundStudio({ children }: { children: ReactNode }) {
  const { d, modal, open, save, toast, radio } = useApp();
  const prefs = d.studio;
  const [tab, show] = useState<Tab>("Ambience"),
    [values, setValues] = useState<Levels>({}),
    [title, name] = useState(""),
    [master, volume] = useState(prefs.master ?? 0.72),
    [paused, pause] = useState(false);
  const [status, update] = useState<Record<string, LayerStatus>>({}),
    [video, watch] = useState<Station>(),
    [external, setExternal] = useState<Station>();
  const visible = modal?.type === "sounds";
  useEffect(() => {
    if (visible && modal?.text === "Settings") show("Settings");
    if (visible && modal?.text === "Mixer") show("Mixer");
    if (visible && modal?.text === "Saved") show("Your music");
    if (visible && modal?.text === "Radio") show("Radio");
  }, [visible, modal?.text]);
  useEffect(() => {
    if (!video && radio.host) radio.dock();
  }, [video, radio.host]);
  const resting = d.timer?.kind === "Break",
    hold = resting && prefs.breakMusic === "Pause",
    quiet = resting ? prefs.breakAmbience : "Continue";
  const current = scapes.find((s) => s.name === title);
  const selected = Object.keys(values).filter((n) => values[n] > 0);
  const music = useMusic(hold || paused, master, recent);
  useEffect(() => {
    volume(prefs.master ?? 0.72);
  }, [prefs.master]);
  useEffect(() => {
    music.volume(prefs.musicVolume ?? 0.65);
  }, [prefs.musicVolume]);
  const { kind, breaks, volume: level } = prefs.tick;
  const movement = resting && !breaks ? "Off" : kind;
  useEffect(
    () => followTimer(d.timer, movement),
    [d.timer?.id, d.timer?.from, d.timer?.limit, movement],
  );
  useEffect(
    () => tickVolume(master, level),
    [master, level, movement, d.timer?.from],
  );
  function setVolume(key: "master" | "musicVolume", value: number) {
    if (key === "master") volume(value);
    else music.volume(value);
    void save(
      (v) => {
        v.studio[key] = value;
      },
      undefined,
      { group: "volume:" + key },
    );
  }
  const hasLayers = selected.length > 0,
    active = hasLayers || !!music.song;
  const playing =
    !paused &&
    ((hasLayers && quiet !== "Pause") ||
      (!!music.song && !music.paused && !hold));
  const toggle = () => {
    unlock();
    pause(!paused && playing);
    if (!playing && music.song && !hasLayers) music.setPaused(false);
  };
  const allStations = [
    ...stations,
    ...prefs.stations
      .filter((s) => !s.archived)
      .map((s) => customStation(s.name, s.url))
      .filter((s): s is Station => !!s),
  ];
  const playlist = usePlaylist(
    allStations,
    {
      station: (s) => tune(s, true),
      song: (s) => {
        unlock();
        watch(undefined);
        pause(false);
        music.start([s]);
      },
      stop: () => {
        watch(undefined);
        music.stop();
      },
    },
    hold || paused || music.paused,
  );
  const previous = useRef(d.timer?.id);
  const beforeMute = useRef(master);
  const pending = useRef("");
  function recent(id: string) {
    if (!id || prefs.recent[0] === id) return;
    void save(
      (v) => {
        v.studio.recent = [
          id,
          ...v.studio.recent.filter((x) => x !== id),
        ].slice(0, 24);
      },
      undefined,
      { passive: true },
    );
  }
  function apply(levels: Levels, title = "", id = "") {
    unlock();
    const next = normalise(levels);
    if (levels["Lo-fi"])
      toast("The old synthesized beat is retired. Choose a station in Radio.");
    if (!window.AudioContext) {
      toast("Web Audio isn’t supported in this browser.");
      return;
    }
    pending.current = id;
    setValues(next);
    name(title);
    pause(false);
    update((old) =>
      Object.fromEntries(
        Object.keys(next)
          .filter((k) => old[k])
          .map((k) => [k, old[k]]),
      ),
    );
  }
  function change(n: string, value: number) {
    apply(
      { ...values, [n]: value },
      "",
      value && !values[n] ? "sound:" + n : pending.current,
    );
  }
  function visit(next: Tab) {
    setExternal(undefined);
    show(next);
  }
  function tune(s: Station, queued = false) {
    if (!queued) {
      playlist.cancel();
      show("Radio");
    }
    setExternal(s.external ? s : undefined);
    if (s.external) return;
    unlock();
    pause(false);
    if (s.stream) {
      watch(undefined);
      music.start([
        {
          name: s.name,
          stream: s.stream,
          key: s.key,
          events: queued ? playlist.events : undefined,
        },
      ]);
    } else {
      music.stop();
      if (video?.key !== s.key) radio.pin?.(null);
      watch(s);
      if (!queued) open(null);
    }
  }
  function startPiano(i = 0) {
    playlist.cancel();
    unlock();
    watch(undefined);
    pause(false);
    music.start(collection, i);
  }
  useEffect(() => {
    if (!visible) setExternal(undefined);
  }, [visible]);
  useEffect(() => {
    const t = d.timer;
    if (
      t &&
      t.id !== previous.current &&
      t.kind === "Focus" &&
      prefs.focus &&
      document.hasFocus()
    ) {
      const found =
        scapes.find((s) => s.id === prefs.focus) ||
        d.mixes.find((m) => !m.archived && "mix:" + m.name === prefs.focus);
      if (found) apply(found.levels, found.name, prefs.focus);
    }
    previous.current = t?.id;
  }, [d.timer?.id]);
  useEffect(() => {
    const off = paused || quiet === "Pause";
    mix(off ? {} : values, master, quiet === "Quieter" ? 0.27 : 1, (n, s) => {
      update((old) => ({ ...old, [n]: s }));
    });
    if (off) update({});
  }, [values, master, paused, quiet]);
  useEffect(() => {
    const key = pending.current;
    if (
      key &&
      selected.some(
        (n) =>
          status[n] === "ready" &&
          (!key.startsWith("sound:") || key === "sound:" + n),
      )
    ) {
      pending.current = "";
      recent(key);
    }
  }, [status, values]);
  useEffect(() => stopLayers, []);
  const failed = selected.filter((n) => status[n] === "error");
  const loading = selected.some((n) => status[n] === "loading");
  const summary =
    title ||
    (hasLayers
      ? selected.length === 1
        ? label(selected[0])
        : "Custom mix"
      : music.song?.name || "Choose a soundscape");
  const description = hasLayers
    ? selected.map(label).join(", ")
    : music.song
      ? "Music"
      : "Or build a mix of your own";
  function stop() {
    apply({});
    if (!video) playlist.cancel();
    music.stop();
  }
  function remove(id: string) {
    const mix = id.startsWith("mix:");
    void save(
      (v) => removeRows(v, mix ? "mixes" : "stations", [id.slice(4)]),
      "Moved to Trash",
      true,
    ).then((ok) => {
      if (!ok) return;
      if (video?.key === id) watch(undefined);
      if (music.song?.key === id) music.stop();
    });
  }
  function layer(n: string) {
    const value = values[n] || 0;
    return (
      <div className={"layer " + (value ? "on" : "")} key={n}>
        <button
          className="layer-name"
          aria-label={"Toggle " + label(n)}
          aria-pressed={!!value}
          onClick={() => change(n, value ? 0 : 0.45)}
        >
          <span>
            <Glyph name={n} />
          </span>
          {label(n)}
        </button>
        <Fave id={"sound:" + n} name={label(n)} />
        {!!value && (
          <Range name={label(n)} value={value} on={(v) => change(n, v)} />
        )}
        {!!value && <small>{Math.round(value * 100)}%</small>}
      </div>
    );
  }
  function scape(s: (typeof scapes)[number]) {
    const isOn = title === s.name && playing;
    return (
      <div className="station" key={s.id}>
        <button
          aria-label={(isOn ? "Pause " : "Play ") + s.name}
          aria-pressed={isOn}
          onClick={() => (isOn ? pause(true) : apply(s.levels, s.name, s.id))}
        >
          {isOn ? <Pause size={16} /> : <Play size={16} />}
          <span>
            <strong>{s.name}</strong>
            <small>{Object.keys(s.levels).join(", ")}</small>
          </span>
        </button>
        <Fave id={s.id} name={s.name} />
      </div>
    );
  }
  function station(s: Station) {
    return (
      <div className="station" key={s.key}>
        <button
          onClick={() => tune(s)}
          aria-label={"Listen to " + s.name}
          aria-current={
            s.key === video?.key || s.key === music.song?.key
              ? "true"
              : undefined
          }
        >
          {s.external ? <ExternalLink size={16} /> : <Play size={16} />}
          <span>
            <strong>{s.name}</strong>
            <small>
              {s.external
                ? "Classical on YouTube"
                : s.stream
                  ? "Direct stream"
                  : s.genre +
                    ", " +
                    (s.live
                      ? "Live radio"
                      : s.genre === "Custom"
                        ? "YouTube"
                        : "Mix")}
            </small>
          </span>
        </button>
        <Fave id={s.key} name={s.name} />
        {s.genre === "Custom" && (
          <Icon
            label={"Remove " + s.name}
            i={Trash2}
            act={() => remove(s.key)}
          />
        )}
      </div>
    );
  }
  function saved(id: string) {
    const scene = scapes.find((s) => s.id === id),
      radio = allStations.find((s) => s.key === id),
      mix = d.mixes.find((m) => !m.archived && "mix:" + m.name === id);
    if (scene) return scape(scene);
    if (radio) return station(radio);
    if (id.startsWith("sound:") && sounds.includes(id.slice(6)))
      return layer(id.slice(6));
    if (id === "piano")
      return (
        <button key={id} onClick={() => startPiano()}>
          <Music2 />
          Meditation Impromptu
        </button>
      );
    if (mix)
      return (
        <div className="station" key={id}>
          <button onClick={() => apply(mix.levels, mix.name, id)}>
            <Layers />
            <span>
              <strong>{mix.name}</strong>
              <small>
                {Object.keys(mix.levels)
                  .filter((n) => mix.levels[n])
                  .join(", ")}
              </small>
            </span>
          </button>
          <Icon
            i={Trash2}
            label={"Remove " + mix.name}
            act={() => remove(id)}
          />
        </div>
      );
  }
  return (
    <statusContext.Provider
      value={{
        ambience: hasLayers ? summary : "",
        station: video?.name || (music.song?.stream ? music.song.name : ""),
        stopAmbience: () => {
          setValues({});
          name("");
          pending.current = "";
          update({});
        },
        setMaster: (value) => setVolume("master", value),
        active,
        playing,
        toggle,
        localSong: music.song?.file,
        snapshot: {
          levels: values,
          master,
          music:
            video?.key || music.song?.recording?.file || music.song?.key || "",
          musicVolume: music.level,
        },
        restore: (v, label, file) => {
          playlist.cancel();
          volume(v.master);
          music.volume(v.musicVolume);
          apply(v.levels, label);
          const i = collection.findIndex((s) => s.recording?.file === v.music);
          const station = allStations.find((s) => s.key === v.music);
          if (file) {
            watch(undefined);
            music.start([{ name: file.name, file }]);
          } else if (v.music === "piano") startPiano();
          else if (i >= 0) startPiano(i);
          else if (station && !station.external) tune(station);
          else {
            watch(undefined);
            music.stop();
          }
        },
      }}
    >
      <FloatingRadio.Provider value={!!video && !radio.host}>
        {children}
        {video && (
          <Youtube
            key={video.key + "-" + (playlist.run?.serial ?? "manual")}
            station={video}
            events={
              playlist.item?.station?.key === video.key
                ? playlist.events
                : undefined
            }
            played={() => recent(video.key)}
            hold={hold || (!!playlist.run && paused)}
            docked={!!modal}
            back={() => {
              visit("Radio");
              open({ type: "sounds" });
            }}
            close={() => {
              playlist.cancel();
              watch(undefined);
            }}
          />
        )}
        {visible && (
          <Dialog name="Sound Studio" wide>
            <div className="sound-shell">
              <div className="sound-tabs">
                {tabs.map((t, i) => {
                  const Glyph = [Headphones, Radio, Music2, Watch, Bell][i];
                  return (
                    <button
                      key={t}
                      aria-pressed={
                        tab === t ||
                        (t === "Ambience" &&
                          (tab === "Mixer" || tab === "Saved"))
                      }
                      onClick={() => visit(t)}
                    >
                      <Glyph />
                      {t}
                    </button>
                  );
                })}
                <Icon
                  label="Sound settings and downloads"
                  cls={tab === "Settings" ? "selected" : ""}
                  i={Settings2}
                  act={() => visit("Settings")}
                />
              </div>
              <div className="sound-body" key={external?.key || tab}>
                {(tab === "Ambience" || tab === "Mixer" || tab === "Saved") && (
                  <div className="row wrap filters">
                    {(["Ambience", "Mixer", "Saved"] as const).map((k) => (
                      <button
                        key={k}
                        aria-pressed={tab === k}
                        onClick={() => visit(k)}
                      >
                        {k === "Ambience" ? "Soundscapes" : k}
                      </button>
                    ))}
                  </div>
                )}
                {tab === "Saved" && <Saved render={saved} />}
                {tab === "Ticking" && (
                  <section className="tick-section">
                    <h3>Movement</h3>
                    <Ticking />
                    <p>Ticking follows the timer and stops when you pause.</p>
                  </section>
                )}
                {tab === "Alarm" && <Alarm />}
                {tab === "Ambience" && (
                  <div className="soundscapes">{scapes.map(scape)}</div>
                )}
                {tab === "Mixer" && (
                  <>
                    <MixActions
                      values={values}
                      enabled={hasLayers}
                      clear={() => apply({})}
                    />
                    {hasLayers ? (
                      <div className="layers">{selected.map(layer)}</div>
                    ) : (
                      <p>Add a sound to start a mix.</p>
                    )}
                    {selected.length < sounds.length && (
                      <details className="add-sound">
                        <summary>Add a sound</summary>
                        {Object.entries(groups).map(([group, names]) => {
                          const available = names.filter((n) => !values[n]);
                          return available.length ? (
                            <section key={group}>
                              <h3>{group}</h3>
                              <div className="row wrap">
                                {available.map((n) => (
                                  <button
                                    key={n}
                                    aria-label={"Toggle " + label(n)}
                                    onClick={() => change(n, 0.45)}
                                  >
                                    <Glyph name={n} />
                                    {label(n)}
                                  </button>
                                ))}
                              </div>
                            </section>
                          ) : null;
                        })}
                      </details>
                    )}
                  </>
                )}
                {tab === "Radio" &&
                  (external ? (
                    <section className="sound-empty external-radio">
                      <button onClick={() => setExternal(undefined)}>
                        Back to stations
                      </button>
                      <h3>{external.name}</h3>
                      <p>This channel restricts playback in other apps.</p>
                      <div className="row wrap">
                        <a href={external.url} target="_blank" rel="noopener">
                          Open mix on YouTube <ExternalLink size={14} />
                        </a>
                        <a
                          href={
                            "https://www.youtube.com/playlist?list=" +
                            external.playlist
                          }
                          target="_blank"
                          rel="noopener"
                        >
                          Piano playlist <ExternalLink size={14} />
                        </a>
                      </div>
                      <button
                        onClick={() =>
                          tune(stations.find((s) => s.key === "jXAEIWcGXwE")!)
                        }
                      >
                        <Play />
                        Listen here, Lofi Girl Classical
                      </button>
                    </section>
                  ) : (
                    <RadioBrowser stations={allStations} station={station} />
                  ))}
                {tab === "Your music" && (
                  <>
                    <LocalMusic
                      piano={startPiano}
                      files={(files) => {
                        playlist.cancel();
                        unlock();
                        watch(undefined);
                        pause(false);
                        music.start(
                          files.map((file) => ({ file, name: file.name })),
                        );
                      }}
                    />
                    <div className="row wrap line">
                      {(["mixes", "stations", "playlists"] as const).map(
                        (k) => (
                          <button
                            key={k}
                            onClick={() =>
                              open({ type: "manage", collection: k })
                            }
                          >
                            Manage {k}
                          </button>
                        ),
                      )}
                    </div>
                    {music.song?.file && !playlist.run && (
                      <button
                        onClick={() =>
                          open({
                            type: "record",
                            collection: "playlists",
                            files: music.queue.flatMap((s) =>
                              s.file ? [s.file] : [],
                            ),
                          })
                        }
                      >
                        <Bookmark />
                        Save current queue as playlist
                      </button>
                    )}
                    <div className="row between line">
                      <h3>Playlists</h3>
                      <button
                        onClick={() =>
                          open({ type: "record", collection: "playlists" })
                        }
                      >
                        <Plus />
                        New playlist
                      </button>
                    </div>
                    {!d.playlists.some((p) => !p.archived) && (
                      <p>Create a playlist to queue music and stations.</p>
                    )}
                    {d.playlists
                      .filter((p) => !p.archived)
                      .map((p) => {
                        const items = playlistItems(p, allStations);
                        const resume =
                          p.id === prefs.resume?.id &&
                          items.find((x) => x.key === prefs.resume?.key);
                        return (
                          <section key={p.id} className="playlist">
                            <div className="row wrap">
                              <button
                                className="primary"
                                disabled={!items.length}
                                aria-label={"Play playlist " + p.name}
                                onClick={() => playlist.play(p)}
                              >
                                <Play />
                                Play
                              </button>
                              <div className="spacer">
                                <strong>{p.name}</strong>
                                <small>
                                  {items.length} playable,{" "}
                                  {p.repeat ? "Repeat" : "Play once"}
                                  {items.length !== p.tracks.length
                                    ? ", " +
                                      (p.tracks.length - items.length) +
                                      " unavailable"
                                    : ""}
                                </small>
                              </div>
                              {resume && (
                                <button
                                  onClick={() => playlist.play(p, resume.key)}
                                >
                                  Resume
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  open({
                                    type: "record",
                                    collection: "playlists",
                                    id: p.id,
                                  })
                                }
                              >
                                Edit
                              </button>
                            </div>
                            <details>
                              <summary>Track order</summary>
                              {items.map((x, i) => (
                                <button
                                  key={x.key}
                                  className="plain"
                                  aria-pressed={
                                    playlist.run?.id === p.id &&
                                    playlist.run.key === x.key
                                  }
                                  onClick={() => playlist.play(p, x.key)}
                                >
                                  {i + 1}. {x.name}
                                </button>
                              ))}
                            </details>
                          </section>
                        );
                      })}
                  </>
                )}
                {tab === "Settings" && <Settings />}
              </div>
              {failed.length > 0 && (
                <div className="audio-notice" role="alert">
                  Couldn’t load {failed.map(label).join(", ")}.{" "}
                  <button
                    onClick={() => {
                      stopLayers();
                      apply(values, title);
                    }}
                  >
                    <RotateCcw />
                    Retry
                  </button>
                </div>
              )}
              {playlist.list && playlist.item && (
                <div className="row playlistControls">
                  <Icon
                    i={SkipBack}
                    label="Previous in playlist"
                    act={playlist.previous}
                  />
                  <div className="spacer">
                    <strong>
                      {playlist.list.name}, {playlist.index + 1}/
                      {playlist.items.length}
                    </strong>
                    <small>{playlist.item.name}</small>
                  </div>
                  <Icon
                    i={SkipForward}
                    label="Next in playlist"
                    act={playlist.next}
                  />
                  <Icon i={X} label="Stop playlist" act={playlist.stop} />
                </div>
              )}
              {music.song && (
                <div className="music-line row">
                  <Icon
                    i={music.error ? RotateCcw : music.paused ? Play : Pause}
                    label={
                      music.error
                        ? "Retry music"
                        : music.paused
                          ? "Resume music"
                          : "Pause music"
                    }
                    act={() => {
                      pause(false);
                      if (music.error) music.retry();
                      else music.setPaused(!music.paused);
                    }}
                  />
                  <span>{music.error || music.song.name}</span>
                  {music.multiple && (
                    <Icon i={SkipForward} label="Next track" act={music.next} />
                  )}
                  {!playlist.run && music.song.file && (
                    <Icon
                      i={Bookmark}
                      label="Save music queue"
                      act={() =>
                        open({
                          type: "record",
                          collection: "playlists",
                          files: music.queue.flatMap((s) =>
                            s.file ? [s.file] : [],
                          ),
                        })
                      }
                    />
                  )}
                  <Range
                    name="Music"
                    value={music.level}
                    on={(value) => setVolume("musicVolume", value)}
                  />
                  <Icon
                    label="Stop music"
                    i={X}
                    act={() => {
                      playlist.cancel();
                      music.stop();
                    }}
                  />
                </div>
              )}
              {(!video || hasLayers) && (
                <div className="sound-transport">
                  <button
                    className="transport-play"
                    aria-label={playing ? "Pause mix" : "Resume mix"}
                    disabled={!active}
                    onClick={toggle}
                  >
                    {loading ? (
                      <LoaderCircle className="spin" />
                    ) : playing ? (
                      <Pause fill="currentColor" />
                    ) : (
                      <Play fill="currentColor" />
                    )}
                  </button>
                  <button className="summary" onClick={() => visit("Mixer")}>
                    <strong>{summary}</strong>
                    <small>
                      {resting && (hold || quiet !== "Continue")
                        ? "Break settings active"
                        : description}
                    </small>
                  </button>
                  {current && !video && (
                    <button
                      className="song-pair"
                      onClick={() =>
                        tune(stations.find((s) => s.key === current.pair)!)
                      }
                    >
                      <Music2 />
                      Pair music
                    </button>
                  )}
                  {hasLayers && tab !== "Mixer" && (
                    <button className="edit-mix" onClick={() => visit("Mixer")}>
                      <SlidersHorizontal />
                      Edit mix
                    </button>
                  )}
                  <div className="master row">
                    <Icon
                      i={master ? Volume2 : VolumeX}
                      label={master ? "Mute master" : "Unmute master"}
                      act={() => {
                        if (master) beforeMute.current = master;
                        setVolume("master", master ? 0 : beforeMute.current);
                      }}
                    />
                    <Range
                      name="Master"
                      value={master}
                      on={(value) => setVolume("master", value)}
                    />
                  </div>
                  {active && (
                    <Icon
                      label={video ? "Stop ambience" : "Stop audio"}
                      i={X}
                      act={stop}
                    />
                  )}
                </div>
              )}
            </div>
          </Dialog>
        )}
      </FloatingRadio.Provider>
    </statusContext.Provider>
  );
}

function MixActions({
  values,
  enabled,
  clear,
}: {
  values: Levels;
  enabled: boolean;
  clear: () => void;
}) {
  const [title, set] = useState("");
  const { d, save } = useApp();
  const name = title.trim();
  return (
    <div className="row mix-actions">
      <input
        placeholder="Name this mix"
        aria-label="Mix name"
        maxLength={60}
        value={title}
        onChange={(e) => set(e.target.value)}
      />
      <button
        className="primary"
        disabled={!enabled || !name}
        onClick={async () => {
          const ok = await save(
            (v) => {
              v.mixes = [
                { name, levels: values },
                ...v.mixes.filter((x) => x.name !== name),
              ];
            },
            "Mix saved",
            d.mixes.some((m) => m.name === name),
          );
          if (ok) set("");
        }}
      >
        <Bookmark />
        {d.mixes.some((m) => m.name === name) ? "Replace" : "Save mix"}
      </button>
      <button disabled={!enabled} onClick={clear}>
        Clear
      </button>
    </div>
  );
}

function Saved({ render }: { render: (key: string) => ReactNode }) {
  const { d, save } = useApp();
  const [filter, select] = useState("Mixes");
  const items =
    filter === "Mixes"
      ? d.mixes.filter((m) => !m.archived).map((m) => "mix:" + m.name)
      : filter === "Favourites"
        ? d.studio.favourites
        : d.studio.recent;
  return (
    <>
      <div className="row wrap filters">
        {["Mixes", "Favourites", "Recent"].map((k) => (
          <button aria-pressed={filter === k} key={k} onClick={() => select(k)}>
            {k}
          </button>
        ))}
        {filter === "Recent" && !!items.length && (
          <button
            onClick={() =>
              save((v) => {
                v.studio.recent = [];
              })
            }
          >
            Clear history
          </button>
        )}
      </div>
      {items.length ? (
        <div className="saved-list">{items.map(render)}</div>
      ) : (
        <div className="sound-empty">
          <Headphones size={34} />
          {filter === "Mixes"
            ? "Save a mix from the Mixer."
            : filter === "Favourites"
              ? "Tap a heart to save a favourite."
              : "Your recent listening will appear here."}
        </div>
      )}
    </>
  );
}
function LocalMusic({
  piano,
  files,
}: {
  piano: (i: number) => void;
  files: (f: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="radio-local row wrap">
      <div className="row">
        <span className="vinyl">
          <Disc3 />
        </span>
        <div>
          <strong>Meditation Impromptu</strong>
          <small>Kevin MacLeod, Piano, 12 min</small>
        </div>
      </div>
      <button onClick={() => piano(0)}>
        <Play />
        Play album
      </button>
      <button onClick={() => input.current?.click()}>
        <FolderOpen />
        Local files
      </button>
      <input
        hidden
        type="file"
        multiple
        ref={input}
        accept="audio/*"
        onChange={(e) => {
          if (e.target.files?.length) files([...e.target.files]);
          e.target.value = "";
        }}
      />
    </div>
  );
}
function RadioBrowser({
  stations,
  station,
}: {
  stations: Station[];
  station: (s: Station) => ReactNode;
}) {
  const { save } = useApp();
  const [filter, select] = useState("All"),
    [add, toggle] = useState(false),
    [name, title] = useState(""),
    [url, address] = useState(""),
    [error, fail] = useState("");

  const list = stations.filter(
    (s) =>
      filter === "All" ||
      [s.genre, s.activity, s.mood].includes(filter) ||
      (filter === "Live radio" && s.live),
  );
  return (
    <>
      <div className="row filters wrap">
        <h3>{filter === "Custom" ? "My stations" : "YouTube radio"}</h3>
        <select
          aria-label="Filter stations"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="All">All stations</option>
          <option>Live radio</option>
          {(["genre", "mood", "activity"] as const).map((key) => (
            <optgroup
              key={key}
              label={
                key === "genre" ? "Genre" : key === "mood" ? "Mood" : "Activity"
              }
            >
              {[...new Set(stations.map((s) => s[key]).filter(Boolean))].map(
                (k) => (
                  <option key={k}>{k}</option>
                ),
              )}
            </optgroup>
          ))}
        </select>
        <button onClick={() => toggle(!add)}>
          <Plus />
          Add station
        </button>
      </div>
      {add && (
        <form
          className="add-station"
          onSubmit={async (e) => {
            e.preventDefault();
            const s = customStation(name, url.trim());
            if (!s) {
              fail(
                "Use a name and an HTTPS YouTube video, playlist or direct audio URL.",
              );
              return;
            }
            if (
              await save(
                (v) => {
                  v.studio.stations = [
                    { name: s.name, url: s.url },
                    ...v.studio.stations.filter((x) => x.url !== s.url),
                  ];
                },
                "Station saved",
                true,
              )
            ) {
              title("");
              address("");
              toggle(false);
              fail("");
              select("Custom");
            }
          }}
        >
          <div className="row wrap">
            <input
              required
              aria-label="Station name"
              placeholder="Station name"
              value={name}
              maxLength={60}
              onChange={(e) => title(e.target.value)}
            />
            <input
              required
              aria-label="Station URL"
              placeholder="YouTube or direct HTTPS stream"
              type="url"
              value={url}
              onChange={(e) => address(e.target.value)}
            />
            <button className="primary">Save station</button>
          </div>
          <small>
            Only use authorised streams. Saved URLs are included in backups.
          </small>
          {error && <span role="alert">{error}</span>}
        </form>
      )}
      <div className="station-list">{list.map(station)}</div>
      <small className="radio-note">
        Live listings checked 19 Dec 2026. Broadcasts can change.
      </small>
    </>
  );
}
function Alarm() {
  const { d, save, set } = useApp(),
    prefs = d.studio;
  return (
    <div className="sound-settings">
      <section>
        <h3>Alarm</h3>
        <label>
          Timer chime
          <select
            value={d.settings.chime ? prefs.bell : "Off"}
            onChange={(e) => {
              const bell = e.target.value as Prefs["bell"] | "Off";
              if (bell === "Off") set({ chime: false });
              else {
                unlock();
                chime(bell);
                save((v) => {
                  v.studio.bell = bell;
                  v.settings.chime = true;
                });
              }
            }}
          >
            <option>Glass</option>
            <option>Dawn</option>
            <option>Wood</option>
            <option>Off</option>
          </select>
        </label>
      </section>
    </div>
  );
}
function Settings() {
  const { d, save } = useApp(),
    prefs = d.studio;
  const patch = (p: Partial<Prefs>) =>
    save((v) => {
      Object.assign(v.studio, p);
    });
  const [cached, refresh] = useState(new Set<string>()),
    [busy, progress] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    downloaded()
      .then(refresh)
      .catch(() => fail("Offline storage unavailable."));
  }, []);
  return (
    <div className="sound-settings">
      <section>
        <h3>
          <Timer size={17} /> Focus sessions
        </h3>
        <label>
          When focus starts
          <select
            value={prefs.focus}
            onChange={(e) => patch({ focus: e.target.value })}
          >
            <option value="">Keep current audio</option>
            {scapes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            {d.mixes
              .filter((m) => !m.archived)
              .map((m) => (
                <option key={m.name} value={"mix:" + m.name}>
                  Mix, {m.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Ambience on breaks
          <select
            value={prefs.breakAmbience}
            onChange={(e) =>
              patch({ breakAmbience: e.target.value as Prefs["breakAmbience"] })
            }
          >
            <option>Continue</option>
            <option>Quieter</option>
            <option>Pause</option>
          </select>
        </label>
        <label>
          Music on breaks
          <select
            value={prefs.breakMusic}
            onChange={(e) =>
              patch({ breakMusic: e.target.value as Prefs["breakMusic"] })
            }
          >
            <option>Continue</option>
            <option>Pause</option>
          </select>
        </label>
      </section>
      <section>
        <h3>
          <Download size={17} /> Offline packs
        </h3>
        {packs.map(({ name, tracks }) => {
          const ready = tracks.every((r) => cached.has(r.file));
          return (
            <div className="row between" key={name}>
              <span>
                {name}
                <small>
                  {(tracks.reduce((n, t) => n + t.bytes, 0) / 1e6).toFixed(1)}{" "}
                  MB
                </small>
              </span>
              <button
                disabled={!!busy}
                onClick={async () => {
                  fail("");
                  try {
                    progress(name);
                    if (ready) await removePack(tracks);
                    else
                      for (const [i, r] of tracks.entries()) {
                        progress(name + " " + (i + 1) + "/" + tracks.length);
                        await readTrack(r, undefined, true);
                      }
                    refresh(await downloaded());
                  } catch {
                    fail(
                      "Couldn’t update the pack. Check storage and connection.",
                    );
                  } finally {
                    progress("");
                  }
                }}
              >
                {busy.startsWith(name) ? (
                  busy
                ) : ready ? (
                  <>
                    <Check />
                    Remove
                  </>
                ) : (
                  <>
                    <Download />
                    Download
                  </>
                )}
              </button>
            </div>
          );
        })}
        {error && <p role="alert">{error}</p>}
      </section>
      <details>
        <summary>Recording credits & licences</summary>
        <p>
          Meditation Impromptu 01–03 by Kevin MacLeod (incompetech.com), CC BY
          4.0. Field recordings from Freesound, CC0. Recordings were trimmed
          where needed, filtered, levelled and encoded as MP3.
        </p>
        {packs
          .flatMap((p) => p.tracks)
          .map((r) => (
            <div key={r.file}>
              <a href={r.url} target="_blank" rel="noopener">
                {r.layer}, {r.name}
              </a>{" "}
              by {r.creator},{" "}
              <a href={r.terms} target="_blank" rel="noopener">
                {r.licence}
              </a>
            </div>
          ))}
      </details>
    </div>
  );
}
