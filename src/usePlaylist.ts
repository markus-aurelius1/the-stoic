import { useEffect, useRef, useState } from "react";
import type { Data } from "./model";
import { piano, type Station } from "./library";
import { environmentFiles } from "./store";
import type { Song } from "./radio";
import { useApp } from "./ui";

export type List = Data["playlists"][number];
export type PlaybackEvents = {
  state: (playing: boolean) => void;
  ended: () => void;
  failed: () => void;
};
type Run = { id: string; key: string; serial: number; misses: number };
type Output = {
  station: (s: Station) => void;
  song: (s: Song) => void;
  stop: () => void;
};
export function playlistItems(p: List, stations: Station[]) {
  return p.tracks.flatMap((key) => {
    const station = stations.find((s) => s.key === key && !s.external);
    const local = p.local?.find((f) => f.key === key);
    const recording = piano.find((r) => r.file === key);
    return station || local || recording
      ? [
          {
            key,
            name: (station || local || recording)!.name,
            station,
            local,
            recording,
          },
        ]
      : [];
  });
}
export function usePlaylist(stations: Station[], out: Output, held: boolean) {
  const { d, save, toast } = useApp();
  const [run, setRun] = useState<Run>(),
    [running, report] = useState(false);
  const serial = useRef(0),
    current = useRef(run),
    remaining = useRef(0);
  const list = d.playlists.find((p) => p.id === run?.id && !p.archived);
  const items = list ? playlistItems(list, stations) : [];
  const index = items.findIndex((x) => x.key === run?.key);
  const item = items[index];
  function assign(value?: Run) {
    current.current = value;
    setRun(value);
    report(false);
  }
  function cancel() {
    assign();
  }
  function stop() {
    cancel();
    out.stop();
  }
  function play(p: List, key?: string, misses = 0) {
    const items = playlistItems(p, stations),
      next = items.find((i) => i.key === key) || items[0];
    if (!next) {
      toast("No playable tracks. Edit this playlist to add music.");
      return;
    }
    remaining.current = (next.station ? (p.seconds ?? 1500) : 0) * 1000;
    assign({ id: p.id, key: next.key, serial: ++serial.current, misses });
  }
  function step(by: number, failed = false, manual = false) {
    if (!run || !list || current.current?.serial !== run.serial) return;
    const misses = failed ? run.misses + 1 : 0;
    if (misses >= items.length) {
      stop();
      toast("No tracks could play. Check your connection or playlist files.");
      return;
    }
    const pos = index + by;
    if (!manual && pos >= items.length && !list.repeat) {
      stop();
      toast(
        failed
          ? "Last track unavailable. Playlist stopped."
          : "Playlist finished",
      );
      return;
    }
    play(list, items[(pos + items.length) % items.length]?.key, misses);
  }
  const latest = useRef(step);
  latest.current = step;
  const events: PlaybackEvents | undefined = run
    ? {
        state(playing) {
          if (current.current?.serial !== run.serial) return;
          report(playing);
          if (
            playing &&
            (d.studio.resume?.id !== run.id || d.studio.resume.key !== run.key)
          ) {
            void save(
              (v) => {
                if (
                  v.playlists.some(
                    (p) => p.id === run.id && p.tracks.includes(run.key),
                  )
                )
                  v.studio.resume = { id: run.id, key: run.key };
              },
              undefined,
              { passive: true },
            );
          }
        },
        ended() {
          if (current.current?.serial === run.serial) latest.current(1);
        },
        failed() {
          if (current.current?.serial === run.serial) latest.current(1, true);
        },
      }
    : undefined;
  useEffect(() => {
    if (!run) return;
    if (!item) {
      stop();
      toast("The current track or playlist is no longer available.");
      return;
    }
    if (item.station) {
      out.station(item.station);
      return;
    }
    if (item.recording) {
      out.song({
        recording: item.recording,
        name: item.name,
        key: "piano",
        events,
      });
      return;
    }
    out.stop();
    let cancelled = false;
    void environmentFiles(item.local!.files)
      .then((files) => {
        if (cancelled || current.current?.serial !== run.serial) return;
        if (files?.song)
          out.song({ name: item.name, file: files.song, events });
        else events?.failed();
      })
      .catch(() => {
        if (!cancelled) events?.failed();
      });
    return () => {
      cancelled = true;
    };
  }, [run?.serial, item?.key]);
  // Count only actual playback. Waiting for an embed, buffering and breaks do not consume the rotation interval.
  useEffect(() => {
    if (!run || !running || held || !remaining.current) return;
    const start = performance.now(),
      timer = window.setTimeout(() => {
        if (current.current?.serial === run.serial) latest.current(1);
      }, remaining.current);
    return () => {
      clearTimeout(timer);
      if (current.current?.serial === run.serial)
        remaining.current = Math.max(
          1,
          remaining.current - (performance.now() - start),
        );
    };
  }, [running, held, run?.serial]);
  return {
    list,
    items,
    index,
    item,
    run,
    events,
    play,
    stop,
    cancel,
    next: () => step(1, false, true),
    previous: () => step(-1, false, true),
  };
}
