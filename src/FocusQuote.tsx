import { useState, useEffect, useMemo, useRef } from "react";
import { Shuffle, Ellipsis } from "lucide-react";
import { useApp } from "./ui.tsx";
import { elapsed } from "./model.ts";
import { createEngine, moodFor, steps, type Quote } from "./quotes.ts";
import focus from "./quotes-focus.json";

type Library = { quotes: Quote[]; sources: { title: string }[] };

export function FocusQuote({
  time,
  finished,
}: {
  time: number;
  finished: boolean;
}) {
  const { d, save, toast } = useApp(),
    { at, pool, seed, every } = d.quotes,
    t = d.timer;
  const mood = finished
    ? "done"
    : moodFor({
        running: !!t?.from,
        paused: !!t && !t.from,
        kind: t?.kind ?? "",
      });
  const key = pool === "Full" ? "full" : mood;
  const [full, loaded] = useState<Library>();
  useEffect(() => {
    if (pool === "Full" && !full)
      void import("./quotes.json")
        .then((m) => loaded(m.default))
        .catch(() => toast("Could not load the quote library."));
  }, [pool, full]);
  const library = key === "full" ? full : focus;
  const get = useMemo(
    () =>
      library &&
      createEngine(
        key === "full"
          ? library.quotes
          : library.quotes.filter((q) => q.mood === key),
        seed,
      ),
    [library, key, seed],
  );
  const position = at[key] + steps(t ? elapsed(t, time) : 0, every);
  const item = get?.(position);
  const [shown, show] = useState(item),
    [requested, request] = useState(""),
    [source, reveal] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!item || shown === item) return;
    if (
      !shown ||
      !d.settings.motion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      show(item);
      return;
    }
    const id = setTimeout(() => show(item), 420);
    return () => clearTimeout(id);
  }, [shown, item, d.settings.motion]);
  useEffect(() => {
    if (requested && requested !== key + position) request("");
  }, [key, position]);
  async function next() {
    let target = 0;
    const offset = position - at[key];
    if (
      await save(
        (v) => {
          target = ++v.quotes.at[key];
        },
        undefined,
        { passive: true },
      )
    )
      request(key + (target + offset));
  }
  const line = shown ? shown.text + " — " + shown.author : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(line);
      toast("Quote copied");
    } catch {
      toast("Could not copy. Select the quote to copy it.");
    }
    menu.current?.hidePopover();
  }
  return (
    <figure
      className="focus-quote"
      data-long={(shown?.text.length ?? 0) > 130 || undefined}
    >
      <div className={shown !== item ? "swap" : undefined}>
        <blockquote>{shown?.text}</blockquote>
        <figcaption>{shown?.author}</figcaption>
      </div>
      <button
        className="icon"
        aria-label="Next quote"
        data-key="q"
        onClick={next}
      >
        <Shuffle />
      </button>
      <button
        className="icon"
        aria-label="Quote options"
        popoverTarget="quote-options"
        disabled={!shown}
        onClick={() => reveal(false)}
      >
        <Ellipsis />
      </button>
      <div
        className="quote-options"
        ref={menu}
        id="quote-options"
        popover="auto"
      >
        <button onClick={copy}>Copy</button>
        <button aria-expanded={source} onClick={() => reveal(!source)}>
          Source
        </button>
        {source && shown && <p>{focus.sources[shown.source].title}</p>}
      </div>
      <span className="focus-status" aria-live="polite" aria-atomic="true">
        {requested === key + position && shown === item ? line : ""}
      </span>
    </figure>
  );
}
