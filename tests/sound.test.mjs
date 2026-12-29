import { test } from "node:test";
import assert from "node:assert/strict";
import { stat, readdir } from "node:fs/promises";
import { initial, restoreData, intoSecond, display } from "../src/model.ts";
import { blendSeam, equalPower, reversePower } from "../src/loop.ts";
import {
  scores,
  packs,
  sounds,
  scapes,
  stations,
  customStation,
  groups,
} from "../src/library.ts";
import recordings from "../src/recordings.json" with { type: "json" };

test("field library and packs match locally distributed stereo assets and credits", async () => {
  const files = await readdir("public/audio");
  assert.deepEqual(
    files.filter((f) => f.endsWith(".mp3")).sort(),
    recordings.map((r) => r.file.split("/").pop()).sort(),
  );
  assert.deepEqual(
    packs.flatMap((p) => p.tracks.map((r) => r.file)).sort(),
    recordings.map((r) => r.file).sort(),
  );
  for (const layer of sounds.filter(
    (k) => !groups.Noise.includes(k) && !scores.includes(k),
  ))
    assert(recordings.some((r) => r.layer === layer));
  for (const item of recordings) {
    assert.equal((await stat("public" + item.file)).size, item.bytes);
    assert(item.creator && item.name && item.seconds >= 30);
    assert.equal(
      item.licence,
      item.layer === "Piano" ? "CC BY 4.0" : "CC0 1.0",
    );
    for (const url of [item.src, item.url, item.terms])
      assert.equal(new URL(url).protocol, "https:");
  }
});
test("all soundscapes have playable sources and music pairings", () => {
  assert.equal(scapes.length, 13);
  assert.equal(
    scapes.filter((s) => s.id.endsWith("-air") && !s.levels.Thunderstorm)
      .length,
    5,
  );
  for (const s of scapes) {
    assert(Object.keys(s.levels).length >= 3);
    for (const [name, value] of Object.entries(s.levels)) {
      assert(sounds.includes(name));
      assert(value > 0 && value <= 1);
    }
    assert(stations.find((t) => s.pair === t.video));
  }
});
test("station catalogue, custom addresses and fallback targets", () => {
  assert.equal(new Set(stations.map((s) => s.key)).size, 16);
  assert.deepEqual(
    stations.filter((s) => s.external).map((s) => s.name),
    ["HALIDONMUSIC"],
  );
  for (const s of stations) {
    assert(s.playlist || s.alternates?.length);
    assert.equal(customStation("Radio", s.url).video, s.video);
    assert.match(s.channel, /^https:\/\/www\.youtube\.com\/@/);
    if (s.playlist)
      assert.equal(
        customStation(
          "Playlist",
          "https://www.youtube.com/playlist?list=" + s.playlist,
        ).playlist,
        s.playlist,
      );
  }
  const id = stations[0].video;
  assert.equal(customStation("Radio", "https://youtu.be/" + id).video, id);
  assert.equal(
    customStation("Radio", "https://www.youtube.com/live/" + id).video,
    id,
  );
  for (const invalid of [
    "javascript:void(0)",
    "file:///tmp",
    "https://youtube.com/@LofiGirl",
    "https://youtu.be/short",
    "https://googlevideo.com/",
  ])
    assert.equal(customStation("x", invalid), undefined);
});
test("native loop splice joins consecutive original samples on both channels", () => {
  for (const phase of [0, 0.75]) {
    const samples = Float32Array.from(
      { length: 44100 },
      (_, i) => Math.sin(i * 0.133 + phase) * 0.3,
    );
    const original = samples.slice();
    blendSeam(samples, 4000);
    assert.deepEqual(samples.slice(0, 40101), original.slice(0, 40101));
    assert.equal(samples.at(-1), original[3999]);
    assert.equal(
      samples[4000] - samples.at(-1),
      original[4000] - original[3999],
    );
    assert(samples.every(Number.isFinite));
  }
  for (let i = 0; i < equalPower.length; i++)
    assert(Math.abs(equalPower[i] ** 2 + reversePower[i] ** 2 - 1) < 1e-6);
});
test("legacy mixes and tracking data survive an upgrade and new preferences round trip", () => {
  const old = initial();
  delete old.studio;
  old.mixes = [{ name: "Desk", levels: { Rain: 0.35, "Lo-fi": 0.22 } }];
  const migrated = restoreData(old);
  assert.deepEqual(migrated.mixes, old.mixes);
  assert.deepEqual(migrated.entries, old.entries);
  migrated.studio.favourites.push("library");
  migrated.studio.recent.push("library");
  migrated.studio.breakMusic = "Pause";
  assert.deepEqual(restoreData(JSON.parse(JSON.stringify(migrated))), migrated);
  assert.deepEqual(initial().studio.favourites, []);
});

test("tick phase follows ceiling for countdown and floor for stopwatch across resume", () => {
  const d = initial();
  const t = (d.timer = {
    ...d.draft,
    id: "clock",
    from: 10000,
    parts: [{ start: 1000, end: 1320 }],
    limit: 5250,
  });
  for (const [limit, edge] of [
    [5250, 10930],
    [0, 10680],
  ]) {
    t.limit = limit;
    assert.equal(intoSecond(t, edge - 1), 999);
    assert.notEqual(display(d, edge - 1), display(d, edge));
    assert.equal(intoSecond(t, edge), 0);
    assert.equal(intoSecond(t, edge + 123), 123);
  }
});
