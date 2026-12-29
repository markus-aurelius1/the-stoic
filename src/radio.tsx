import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  PictureInPicture2,
  PanelTopClose,
  ExternalLink,
  RotateCcw,
  GripVertical,
  Radio,
  X,
  UserRound,
  Grip,
  Tv,
  Ellipsis,
  Pause,
  Play,
  ChevronDown,
} from "lucide-react";
import { routeMusic } from "./sound";
import { piano, readTrack, type Station, type Recording } from "./library";
import { usePlayerLayout } from "./usePlayerLayout";
import { useDesktopRadio, windowHandle } from "./desktopRadio";
import { useApp } from "./ui";
import "./player.css";
import type { PlaybackEvents } from "./usePlaylist";
import { watchReading } from "./miniState.ts";
import { numerals } from "./focusTime.ts";
import { customColors } from "./appearance.ts";

function RadioTime() {
  const { snapshot, d, toggle, modal, open } = useApp();
  const time = useRef<HTMLTimeElement>(null);
  const line = useRef<HTMLElement>(null);
  const timer = d.timer;
  useLayoutEffect(() => {
    const digits = time.current!,
      bar = line.current!;
    const host = digits.ownerDocument.defaultView!;
    return watchReading(snapshot, host, (value) => {
      digits.textContent = numerals(value.time);
      bar.style.transform = "scaleX(" + value.progress + ")";
    });
  }, [snapshot]);
  const subject = !timer
    ? "Ready"
    : timer.kind === "Break"
      ? "Break"
      : snapshot.subject;
  const action = timer?.from ? "Pause" : "Start";
  return (
    <>
      <i ref={line} />
      <time role="timer" ref={time} />
      <span title={subject}>{subject}</span>
      <button
        title={action + " timer"}
        aria-label={action + " timer"}
        disabled={snapshot.prompt === "finished"}
        onClick={() => {
          if (snapshot.prompt === "break") {
            open(null);
            modal?.action?.();
          } else toggle();
        }}
      >
        {timer?.from ? <Pause /> : <Play />}
      </button>
    </>
  );
}

type Player = {
  pauseVideo: () => void;
  playVideo: () => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  getPlaylistIndex: () => number;
  getVolume: () => number;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  mute: () => void;
  destroy: () => void;
};
type Transfer = {
  playing: boolean;
  start: number;
  index: number;
  volume: number;
  muted: boolean;
};
type API = { Player: new (element: HTMLElement, options: object) => Player };
declare global {
  interface Window {
    YT?: API;
    onYouTubeIframeAPIReady?: () => void;
  }
}
const loading = new WeakMap<Window, Promise<API>>();
function youtube(owner: Window) {
  if (owner.YT?.Player) return Promise.resolve(owner.YT);
  const pending = loading.get(owner);
  if (pending) return pending;
  const ready = new Promise<API>((resolve, reject) => {
    const script = owner.document.createElement("script");
    const failed = () => {
      script.remove();
      loading.delete(owner);
      reject(Error("YouTube did not load"));
    };
    const timer = setTimeout(failed, 14000);
    owner.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve(owner.YT!);
    };
    script.onerror = () => {
      clearTimeout(timer);
      failed();
    };
    script.src = "https://www.youtube.com/iframe_api";
    owner.document.head.append(script);
  });
  loading.set(owner, ready);
  return ready;
}
export function Youtube({
  station: s,
  volume,
  onStatus,
  playRequest,
  back,
  played,
  hold,
  close,
  docked,
  events,
}: {
  events?: PlaybackEvents;
  station: Station;
  volume: number;
  onStatus: (playing: boolean) => void;
  playRequest: number;
  back: () => void;
  played: () => void;
  hold: boolean;
  close: () => void;
  docked: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    current = useRef<Player | undefined>(undefined),
    holding = useRef(hold),
    onPlay = useRef(played);
  const level = useRef(volume);
  level.current = volume;
  useEffect(() => {
    current.current?.setVolume?.(Math.round(volume * 100));
  }, [volume]);
  const callbacks = useRef(events);
  callbacks.current = events;
  const { radio, d } = useApp();
  const host = radio.host;
  const desktop = useDesktopRadio(!!radio.pin, !!host, close);
  const playerWindow = radio.pin ? desktop.child : host;
  const waiting = !!radio.pin && !desktop.child && !desktop.failed;
  const layout = usePlayerLayout(docked || !!host);
  const handoff = useRef<Transfer | undefined>(undefined);
  onPlay.current = played;
  holding.current = hold;
  const recheck = useRef<((play?: boolean) => void) | undefined>(undefined);
  const requested = useRef(playRequest);
  useEffect(() => {
    if (requested.current !== playRequest) {
      requested.current = playRequest;
      recheck.current?.(true);
    }
  }, [playRequest]);
  useEffect(() => {
    recheck.current?.();
  }, [hold]);
  const [retry, reload] = useState(0),
    [alternative, choose] = useState(0),
    [error, fail] = useState("");
  const playlist = alternative || !s.video ? s.playlist : undefined;
  const video = alternative ? s.alternates?.[alternative - 1] : s.video;
  const url = playlist
    ? "https://www.youtube.com/playlist?list=" + playlist
    : "https://www.youtube.com/watch?v=" + video;
  // Browsing contexts cannot share a live iframe. Transfer only the
  // playback settings exposed by YouTube, never the media itself.
  function snapshot(resume: boolean) {
    const p = current.current;
    if (!p?.getPlayerState) return;
    handoff.current = {
      playing: resume && p.getPlayerState() === 1,
      start: !alternative && s.live ? 0 : Math.floor(p.getCurrentTime()),
      index: playlist ? p.getPlaylistIndex() : 0,
      volume: p.getVolume(),
      muted: p.isMuted(),
    };
  }
  async function move() {
    if (radio.pin && desktop.child) {
      radio.pin(host ? null : desktop.child);
      return;
    }
    snapshot(true);
    if (host) radio.dock();
    else if (!(await radio.open())) handoff.current = undefined;
  }
  useEffect(() => {
    if (waiting) return;
    const box = ref.current!;
    const doc = box.ownerDocument;
    const owner = doc.defaultView!;
    const transfer = handoff.current;
    handoff.current = undefined;
    const mount = doc.createElement("iframe");
    const embed = new URL(
      "https://www.youtube.com/embed/" + (playlist ? "videoseries" : video),
    );
    embed.searchParams.set("enablejsapi", "1");
    embed.searchParams.set("origin", location.origin);
    embed.searchParams.set("playsinline", "1");
    if (playlist) embed.searchParams.set("list", playlist);
    if (transfer && transfer.start > 0)
      embed.searchParams.set("start", String(transfer.start));
    if (playlist && transfer && transfer.index > 0)
      embed.searchParams.set("index", String(transfer.index));
    mount.title = "YouTube video player";
    mount.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    mount.allowFullscreen = true;
    mount.referrerPolicy = "strict-origin-when-cross-origin";
    mount.src = embed.href;
    let player: Player | undefined,
      disposed = false,
      visible = false,
      reported = false,
      ready = false,
      resume = transfer ? transfer.playing : !!callbacks.current;
    fail("");
    const timer = setTimeout(() => {
      fail("YouTube is taking too long. Check your connection.");
      callbacks.current?.failed();
    }, 20000);
    const pause = () => player?.pauseVideo?.();
    function visibility() {
      if (disposed) return;
      if (doc.hidden || !visible || holding.current) {
        if (ready) {
          if (callbacks.current && player?.getPlayerState?.() === 1)
            resume = true;
          pause();
          callbacks.current?.state(false);
        }
      } else if (ready && resume) {
        resume = false;
        player?.playVideo();
      }
    }
    const observer = new owner.IntersectionObserver(
      ([entry]) => {
        visible =
          entry.intersectionRatio > 0.5 &&
          entry.intersectionRect.width >= 200 &&
          entry.intersectionRect.height >= 200;
        visibility();
      },
      { threshold: [0, 0.5, 1] },
    );
    recheck.current = (play) => {
      if (play && ready && visible && !doc.hidden && !holding.current)
        resume = true;
      visibility();
    };
    observer.observe(box);
    doc.addEventListener("visibilitychange", visibility);
    const closing = () => {
      if (!handoff.current) snapshot(false);
    };
    playerWindow?.addEventListener("pagehide", closing);
    youtube(owner)
      .then((api) => {
        if (disposed) return;
        box.replaceChildren(mount);
        current.current = player = new api.Player(mount, {
          events: {
            onReady() {
              clearTimeout(timer);
              if (disposed) return;
              ready = true;
              if (!transfer)
                player?.setVolume?.(Math.round(level.current * 100));
              if (transfer) {
                if (Number.isFinite(transfer.volume))
                  player?.setVolume(transfer.volume);
                if (transfer.muted) player?.mute();
              }
              fail("");
              visibility();
            },
            onStateChange({ data }: { data: number }) {
              if (disposed) return;
              onStatus(data === 1);
              if (data !== 1) {
                callbacks.current?.state(false);
                if (data === 0 && reported) callbacks.current?.ended();
                return;
              }
              if (doc.hidden || !visible || holding.current) {
                pause();
                return;
              }
              fail("");
              callbacks.current?.state(true);
              if (!reported) {
                reported = true;
                onPlay.current();
              }
            },
            onAutoplayBlocked() {
              if (!disposed && callbacks.current)
                fail("Press Play in the video to continue this playlist.");
            },
            onError({ data }: { data: number }) {
              if (!disposed) callbacks.current?.failed();
              clearTimeout(timer);
              if (!disposed)
                fail(
                  [101, 150].includes(data)
                    ? "YouTube blocked embedded playback."
                    : data === 100
                      ? "This video is unavailable."
                      : data === 153
                        ? "YouTube could not identify this player."
                        : "Playback unavailable. Try another selection.",
                );
            },
          },
        });
      })
      .catch((error) => {
        clearTimeout(timer);
        console.warn("YouTube player unavailable", error);
        if (!disposed) box.replaceChildren();
        if (!disposed) {
          fail("Couldn’t connect to YouTube.");
          callbacks.current?.failed();
        }
      });
    return () => {
      disposed = true;
      clearTimeout(timer);
      observer.disconnect();
      doc.removeEventListener("visibilitychange", visibility);
      playerWindow?.removeEventListener("pagehide", closing);
      recheck.current = undefined;
      current.current = undefined;
      if (!owner.closed) player?.destroy();
      box.replaceChildren();
    };
  }, [video, playlist, retry, playerWindow, waiting]);
  const options = s.video && (s.playlist || s.alternates?.length);
  const [more, showMore] = useState(false);
  const moreButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!playerWindow) return;
    playerWindow.document.documentElement.dataset.theme = d.settings.theme;
  }, [playerWindow, d.settings.theme]);
  useLayoutEffect(() => {
    if (more)
      moreButton.current?.parentElement
        ?.querySelector<HTMLElement>(".yt-tools :is(select,a,button)")
        ?.focus();
  }, [more]);
  function dismiss() {
    showMore(false);
    moreButton.current?.focus();
  }
  const panel = (
    <section
      className="yt-panel"
      aria-label={"Study radio, " + s.name}
      style={{ ...layout.style, ...customColors(d.settings) }}
    >
      <div
        className="yt-head"
        onKeyDown={(e) => {
          if (more && e.key === "Escape") {
            e.stopPropagation();
            dismiss();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) showMore(false);
        }}
      >
        <div
          className="yt-tools"
          hidden={!more}
          role="group"
          aria-label="Radio options"
          onClick={(e) => {
            if ((e.target as Element).closest("button,a")) dismiss();
          }}
        >
          {options ? (
            <label className="yt-source">
              <select
                aria-label="Radio selection"
                value={alternative}
                onChange={(e) => {
                  choose(Number(e.target.value));
                  dismiss();
                }}
              >
                <option value={0}>Main selection</option>
                {s.playlist && <option value={1}>Fallback playlist</option>}
                {s.alternates?.map((id, i) => (
                  <option key={id} value={i + 1}>
                    Alternative {i + 1}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
          ) : null}
          {s.channel && (
            <a
              href={s.channel}
              target="_blank"
              rel="noopener"
              title="Official channel"
              aria-label="Official channel"
            >
              <ExternalLink size={16} />
            </a>
          )}
          <a
            aria-label="Sign in"
            href="https://www.youtube.com/signin"
            target="_blank"
            rel="noopener"
            title="Sign in on YouTube, then reload this player. Premium benefits depend on YouTube recognising your account."
          >
            <UserRound />
            <span>Sign in</span>
          </a>
          <a
            href={url}
            target="_blank"
            rel="noopener"
            aria-label="Open on YouTube"
            title="Open on YouTube"
          >
            <Tv />
          </a>
          <button
            title="Reload player after sign-in or retry playback"
            aria-label="Reload radio player"
            onClick={() => reload(retry + 1)}
          >
            <RotateCcw />
          </button>
        </div>
        <div className="yt-main" hidden={more}>
          <button
            className="yt-move"
            aria-label="Move radio player"
            title={
              error ||
              (docked || host
                ? s.name
                : s.name +
                  ". Drag or use arrow keys to move. Double-click to reset")
            }
            {...(host && desktop.child
              ? {
                  ...windowHandle("move"),
                  disabled: false,
                  title: s.name,
                }
              : layout.move)}
          >
            {((!host && !docked) || (host && desktop.child)) && (
              <GripVertical />
            )}
            {hold ? (
              <span role="status">Paused for break</span>
            ) : error ? (
              <span role="alert" title={error}>
                {error}
              </span>
            ) : (
              <strong>{s.name}</strong>
            )}
          </button>
          {!host && !docked && (
            <button
              className="yt-stations"
              aria-label="Stations"
              title="Browse stations"
              onClick={back}
            >
              <Radio />
              <span>Stations</span>
            </button>
          )}
        </div>
        <button
          ref={moreButton}
          title="More"
          aria-label="More radio options"
          aria-expanded={more}
          onClick={() => showMore(!more)}
        >
          {more ? <X /> : <Ellipsis />}
        </button>
        <div className="yt-end" hidden={more}>
          <button
            className="yt-pop"
            onClick={move}
            aria-label={
              host
                ? "Dock radio in The Stoic"
                : "Open radio in Picture-in-Picture"
            }
            title={
              host
                ? "Return to The Stoic"
                : "Pop out radio in Picture-in-Picture"
            }
          >
            {host ? (
              <>
                <PanelTopClose />
                <span>Dock</span>
              </>
            ) : (
              <PictureInPicture2 />
            )}
          </button>
          <button
            onClick={close}
            aria-label="Close radio player"
            title="Close radio player"
          >
            <X />
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className="yt-screen"
        data-message={
          error ? error + " Use reload to try again." : "Loading YouTube…"
        }
      />
      <div className="yt-foot">
        <RadioTime />
        {((!host && !docked) || (host && desktop.child)) && (
          <button
            className="yt-size"
            aria-label="Resize radio player"
            title="Drag or use arrow keys to resize. Double-click to change size"
            {...(host && desktop.child
              ? {
                  ...windowHandle("size"),
                  title: "Resize window",
                }
              : layout.size)}
          >
            <Grip />
          </button>
        )}
      </div>
    </section>
  );
  if (waiting) return null;
  if (desktop.child)
    return (
      <>
        {!host && (
          <div
            className="yt-panel yt-slot"
            ref={desktop.slot}
            style={layout.style}
            aria-hidden="true"
          >
            <div className="yt-head" />
            <div className="yt-screen" />
            <div className="yt-foot" />
          </div>
        )}
        {createPortal(panel, desktop.child.document.body)}
      </>
    );
  return host ? createPortal(panel, host.document.body) : panel;
}

export type Song = {
  name: string;
  recording?: Recording;
  file?: File;
  stream?: string;
  key?: string;
  events?: PlaybackEvents;
};
export const collection: Song[] = piano.map((recording) => ({
  name: recording.name,
  recording,
  key: "piano",
}));
// Native media can keep playing while navigating, without decoding a whole
// album into Web Audio buffers. Only one music source owns playback.
export function useMusic(
  hold: boolean,
  master: number,
  played: (id: string) => void,
) {
  const [queue, setQueue] = useState<Song[]>([]),
    [index, select] = useState(0);
  const [paused, setPaused] = useState(false),
    [level, volume] = useState(0.65);
  const [error, fail] = useState(""),
    [attempt, retry] = useState(0);
  const ref = useRef<HTMLAudioElement | null>(null),
    song = queue[index],
    waiting = hold || paused;
  const routing = useRef<ReturnType<typeof routeMusic>>(undefined);
  const output = useRef(0);
  output.current = level * master;
  const recent = useRef(played);
  recent.current = played;
  function start(list: Song[], at = 0) {
    setQueue(list);
    select(at);
    setPaused(false);
    retry((n) => n + 1);
  }
  function next() {
    select((i) => (i + 1) % queue.length);
    retry((n) => n + 1);
  }
  useEffect(() => {
    fail("");
    if (!song) return;
    const media = new Audio(),
      controller = new AbortController();
    ref.current = media;
    const route = (routing.current = song.stream
      ? undefined
      : routeMusic(media));
    media.volume = route ? 1 : level * master;
    let url = "",
      reported = false;
    const failed = () => {
      if (controller.signal.aborted) return;
      song.events?.state(false);
      song.events?.failed();
      fail(
        song.stream
          ? "Stream unavailable. Check the address or connection."
          : "Unable to play this track. Try again or choose another file.",
      );
    };
    media.onerror = failed;
    media.onpause = () => song.events?.state(false);
    // A disconnected live stream must not enter a rapid reconnect loop.
    media.onended = song.events
      ? song.events.ended
      : song.stream
        ? failed
        : next;
    let stall: number | undefined;
    media.onwaiting = () => {
      song.events?.state(false);
      clearTimeout(stall);
      stall = window.setTimeout(() => {
        if (active.current && media.readyState < 3) failed();
      }, 15000);
    };
    if (route && !song.events && queue.length > 1) {
      media.ontimeupdate = () => {
        if (
          !media.paused &&
          media.duration > 5 &&
          media.duration - media.currentTime < 0.44
        ) {
          media.ontimeupdate = null;
          media.onended = null;
          next();
        }
      };
    }
    media.onplaying = () => {
      route?.set(output.current, 0.115);
      song.events?.state(true);
      clearTimeout(stall);
      fail("");
      if (!reported && song.key) {
        recent.current(song.key);
        reported = true;
      }
    };
    async function load() {
      const blob =
        song.file ||
        (song.recording
          ? await (await readTrack(song.recording, controller.signal)).blob()
          : null);
      if (controller.signal.aborted) return;
      media.src = blob ? (url = URL.createObjectURL(blob)) : song.stream!;
      media.oncanplay = () => {
        if (active.current && media.paused)
          void media.play().catch((error) => {
            if (controller.signal.aborted || !active.current) return;
            if (error?.name === "NotAllowedError")
              fail("Press retry to start playback.");
            else if (error?.name !== "AbortError") failed();
          });
      };
      media.preload = "auto";
    }
    void load().catch(() => {
      if (!controller.signal.aborted) failed();
    });
    return () => {
      controller.abort();
      clearTimeout(stall);
      media.ontimeupdate = media.onwaiting = media.onpause = null;
      media.onended = media.onerror = media.onplaying = media.oncanplay = null;
      routing.current = undefined;
      const release = () => {
        media.pause();
        media.removeAttribute("src");
        media.load();
        route?.dispose();
        if (url) URL.revokeObjectURL(url);
      };
      if (route && !media.paused) {
        route.set(0, 0.055);
        setTimeout(release, 390);
      } else release();
      ref.current = null;
    };
  }, [song, attempt]);
  const active = useRef(false);
  active.current = !waiting;
  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    if (waiting) {
      audio.pause();
      return;
    }
    if (audio.src)
      void audio.play().catch(() => {
        if (ref.current === audio && active.current)
          fail("Press retry to start playback.");
      });
    const timeout = setTimeout(() => {
      if (audio.readyState < 2) {
        fail("Music is taking too long to load.");
        song?.events?.failed();
      }
    }, 18000);
    return () => clearTimeout(timeout);
  }, [waiting, song, attempt]);
  useEffect(() => {
    if (routing.current) {
      if (ref.current && !ref.current.paused)
        routing.current.set(output.current);
    } else if (ref.current) ref.current.volume = master * level;
  }, [level, master]);
  return {
    queue,
    song,
    level,
    volume,
    start,
    next,
    paused,
    setPaused,
    error,
    retry: () => start(queue, index),
    stop: () => start([]),
    multiple: queue.length > 1,
  };
}
