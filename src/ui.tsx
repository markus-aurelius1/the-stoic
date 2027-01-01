import { useSelection } from "./motion";
import { tone, subjectTone, darkTheme } from "./tones.ts";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  Atom,
  ListFilter,
  Ellipsis,
  CalendarDays,
  Columns2,
  PanelsTopLeft,
  Inbox,
  Calculator,
  BookOpen,
  Leaf,
  Music,
  Globe,
  PenTool,
  Code,
  Landmark,
  Star,
  FlaskConical,
  X,
  Plus,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import {
  activeSubjects,
  day,
  format,
  subjectName,
  type Data,
  type Draft,
  type Settings,
  type Entry,
  type Task,
  type Subject,
  type Project,
} from "./model";
export const icons: Record<string, LucideIcon> = {
  Calculator,
  Atom,
  Book: BookOpen,
  Leaf,
  Music,
  Globe,
  Pen: PenTool,
  Code,
  History: Landmark,
  Star,
  Science: FlaskConical,
};
export type Page =
  | "Today"
  | "Focus Studio"
  | "Tasks"
  | "Revision"
  | "Calendar"
  | "Time log"
  | "Analytics"
  | "Reports"
  | "Goals"
  | "Achievements";
export type Modal = {
  from?: string;
  filters?: import("./analysis").StudyFilter;
  finished?: { timer: import("./model.ts").Timer; used: number; auto: boolean };
  type: string;
  collection?: import("./model").Collection;
  ids?: string[];
  files?: File[];
  transfer?: boolean;
  reset?: import("./management.ts").Reset;
  task?: Task;
  selectOnSave?: boolean;
  subject?: Subject;
  project?: Project;
  entry?: Entry;
  rows?: Entry[];
  date?: string;
  id?: string;
  text?: string;
  action?: () => void;
};
export type Context = {
  snapshot: import("./miniState.ts").MiniState;
  radio: import("./useStudyWindow").RadioWindow;
  d: Data;
  now: number;
  today: string;
  rows: Entry[];
  page: Page;
  go: (p: Page) => void;
  save: (
    fn: (v: Data) => void,
    msg?: string,
    backup?: boolean | import("./store").WriteOptions,
  ) => Promise<boolean>;
  set: (patch: Partial<Settings>) => void;
  open: (m: Modal | null) => void;
  toast: (s: string) => void;
  undo: (redo?: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  notice: string;
  reversible: boolean;
  start: (p?: Partial<Draft>, revising?: boolean) => void;
  stop: () => void;
  toggle: () => void;
  modal: Modal | null;
  mini: boolean;
  floating: boolean;
  miniOptions: () => void;
  setMini: (v: boolean) => void;
};
export const AppContext = createContext<Context>(null!);
export const useApp = () => useContext(AppContext);
export function Icon({
  i: Component,
  label,
  act,
  cls = "",
  size = 18,
  disabled = false,
}: {
  i: LucideIcon;
  label: string;
  act: () => void;
  cls?: string;
  size?: number;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={"icon " + cls}
      aria-label={label}
      onClick={act}
      disabled={disabled}
    >
      <Component size={size} />
    </button>
  );
}
export const FloatingRadio = createContext(false);

// A native modal makes everything outside it inert, including YouTube's
// controls. While listening, keep the dialog and the player interactive
// and make the rest of the workspace inert instead.
export function useAppDialog(visible: boolean, close: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const floating = useContext(FloatingRadio);
  const dismiss = useRef(close);
  dismiss.current = close;
  useLayoutEffect(() => {
    if (!visible) return;
    const dialog = ref.current!;
    const active = document.activeElement;
    const opener =
      active?.closest(".backdrop-panel")?.previousElementSibling ?? active;
    function restore() {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    }
    if (opener instanceof HTMLElement) {
      const r = opener.getBoundingClientRect();

      const x = Math.max(
        -0.45,
        Math.min(0.45, (r.left + r.width / 2 - innerWidth / 2) / innerWidth),
      );
      const y = Math.max(
        -0.45,
        Math.min(0.45, (r.top + r.height / 2 - innerHeight / 2) / innerHeight),
      );
      dialog.style.transformOrigin = 50 + x * 100 + "% " + (50 + y * 100) + "%";
    }
    const target = dialog.querySelector<HTMLElement>("[data-autofocus]");
    if (!floating) {
      dialog.showModal();
      target?.focus();
      return restore;
    }
    const workspace = dialog.parentElement!;
    const background = Array.from(workspace.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        !el.matches("dialog, .radio-shade, .yt-panel, .toast, [inert]"),
    );
    dialog.show();
    target?.focus();
    background.forEach((el) => (el.inert = true));
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) dismiss.current();
    }
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      background.forEach((el) => (el.inert = false));
      restore();
    };
  }, [floating, visible]);
  const shade = visible && floating && (
    <div className="radio-shade" aria-hidden="true" onClick={close} />
  );
  return { ref, shade };
}
export function Dialog({
  name,
  children,
  wide = false,
  dismiss,
}: {
  name: string;
  children: ReactNode;
  wide?: boolean;
  dismiss?: () => void;
}) {
  const app = useApp();
  const close = dismiss ?? (() => app.open(null));
  const { ref, shade } = useAppDialog(true, close);
  function dismissPanel() {
    const panel = ref.current;
    if (
      !panel?.matches(":modal") ||
      !app?.d.settings.motion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (panel.contains(document.activeElement) &&
        document.activeElement?.matches(":focus-visible"))
    )
      return close();
    if (panel.hasAttribute("data-leaving")) return;
    panel.setAttribute("data-leaving", "");
    const exit = panel.animate(
      [
        { opacity: 1, scale: "1" },
        { opacity: 0, scale: ".984" },
      ],
      { duration: 105, easing: "ease-in" },
    );
    exit.onfinish = () => {
      if (ref.current === panel && panel.open) {
        panel.removeAttribute("data-leaving");
        close();
      }
    };
  }
  return (
    <>
      {shade}
      <dialog
        ref={ref}
        aria-label={name}
        className={wide ? "wide" : ""}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === ref.current) dismissPanel();
        }}
      >
        <article>
          <div className="row between dialoghead">
            <h2 title={name}>{name}</h2>
            <Icon i={X} label="Close" act={dismissPanel} />
          </div>
          {children}
          {app?.notice && (
            <div className="notice row wrap" role="status">
              <span>{app.notice}</span>
              {app.reversible && (
                <button type="button" onClick={() => app.undo()}>
                  Undo
                </button>
              )}
            </div>
          )}
        </article>
      </dialog>
    </>
  );
}
export function Tabs<T extends string>({
  label,
  options,
  value,
  pick,
}: {
  label?: string;
  options: readonly T[];
  value: string;
  pick: (v: T) => void;
}) {
  const selection = useSelection<HTMLDivElement>(value);
  return (
    <div ref={selection} className="tabs" role="group" aria-label={label}>
      {options.map((v) => (
        <button
          type="button"
          key={v}
          aria-pressed={v === value}
          className={v === value ? "selected" : ""}
          onClick={() => pick(v)}
        >
          {v}
        </button>
      ))}
    </div>
  );
}
export const emojis = Array.from(
  "📚📖📝📒📐📏🎓🎒🧠🔬🔭🧪🧬🧮💻💡🎨🎭🎬🎧🎹🎸📸✍🏆🎯🚀🛸🌍🌎🌏🌙⭐🌈🔥🌊🌱🌿🌻🌵🍀🍎🍊🍉🍇🍓🥑🍕🐱🐶🐼🦊🦉🐳🐬🦋🐝🐢🐘🦁🏀⚽🎾🚲🏠🏛💼📅📌🔑💎💜💙💚🧡🤍",
);
export function SubjectIcon({ s, size = 17 }: { s?: Subject; size?: number }) {
  const useAppTheme = useApp().d.settings.theme;
  if (s && emojis.includes(s.icon))
    return (
      <span data-subject={s.id} style={{ fontSize: size }}>
        {s.icon}
      </span>
    );
  const I = s && Object.hasOwn(icons, s.icon) ? icons[s.icon] : BookOpen;
  return (
    <I
      size={size}
      color={s ? subjectTone(s.color, darkTheme(useAppTheme)) : undefined}
      data-subject={s?.id}
    />
  );
}
export function Tag({ id }: { id: string }) {
  const { d } = useApp(),
    s = d.subjects.find((s) => s.id === id);
  return (
    <span
      className="tag"
      data-subject={id}
      title={subjectName(d, id)}
      style={{ "--color": tone(d, id) } as CSSProperties}
    >
      <i />
      <span className="truncate">{subjectName(d, id)}</span>
    </span>
  );
}
export function Subjects({
  value,
  pick,
  all = false,
  label = "General",
}: {
  value: string;
  pick: (v: string) => void;
  all?: boolean;
  label?: string;
}) {
  const { d } = useApp();
  return (
    <select
      aria-label="Subject"
      title={value ? subjectName(d, value) : label}
      value={value}
      onChange={(e) => pick(e.target.value)}
    >
      <option value="">{label}</option>
      {d.subjects
        .filter((s) => all || s.id === value || activeSubjects(d).includes(s))
        .map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
    </select>
  );
}
export function Field({
  name,
  value,
  on,
  type = "text",
  required = false,
  min,
  max,
  step,
  placeholder,
  autoFocus = false,
  list,
}: {
  name: string;
  value: string | number;
  on: (v: string) => void;
  type?: string;
  required?: boolean;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  placeholder?: string;
  autoFocus?: boolean;
  list?: string;
}) {
  return (
    <label>
      {name}
      <input
        type={type}
        value={value}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        list={list}
        autoFocus={autoFocus}
        data-autofocus={autoFocus || undefined}
        required={required}
        onChange={(e) => on(e.target.value)}
      />
    </label>
  );
}
export function Check({
  name,
  value,
  on,
}: {
  name: string;
  value: boolean;
  on: (v: boolean) => void;
}) {
  return (
    <label className="row check">
      <input
        role="switch"
        type="checkbox"
        checked={value}
        onChange={(e) => on(e.target.checked)}
      />
      {name}
    </label>
  );
}
export function Choice({
  name,
  value,
  items,
  on,
}: {
  name: string;
  value: string;
  items: readonly string[];
  on: (v: string) => void;
}) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => on(e.target.value)}>
        {items.map((i) => (
          <option key={i}>{i}</option>
        ))}
      </select>
    </label>
  );
}
export function Bar({ n, max }: { n: number; max: number }) {
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label="Progress"
      aria-valuenow={max ? Math.min(100, Math.round((n / max) * 100)) : 0}
    >
      <span style={{ width: Math.min(100, max ? (n / max) * 100 : 0) + "%" }} />
    </div>
  );
}
export function Empty({
  children,
  act,
  label,
}: {
  children: ReactNode;
  act?: () => void;
  label?: string;
}) {
  return (
    <div className="empty">
      <Inbox aria-hidden size={30} />
      <p>{children}</p>
      {act && (
        <button type="button" className="plain" onClick={act}>
          {label?.startsWith("New ") && <Plus />}
          {label}
        </button>
      )}
    </div>
  );
}
export function Pager({
  date,
  pick,
  move,
  label,
}: {
  date: string;
  pick: (s: string) => void;
  move: (n: number) => void;
  label?: string;
}) {
  return (
    <div className="row wrap pager" role="group" aria-label="Choose date">
      <Icon i={ChevronLeft} label="Previous" act={() => move(-1)} />
      <label className="pickdate">
        {label ||
          format(date, { day: "numeric", month: "long", year: "numeric" })}
        <input
          type="date"
          aria-label="Choose date"
          value={date}
          onChange={(e) => e.target.value && pick(e.target.value)}
        />
      </label>
      <Icon i={ChevronRight} label="Next" act={() => move(1)} />
      <button type="button" onClick={() => pick(day())}>
        Today
      </button>
    </div>
  );
}
export function Footer({
  remove,
  label = "Save changes",
}: {
  remove?: () => void;
  label?: string;
}) {
  const { open } = useApp();
  return (
    <footer className="row">
      {remove && (
        <button type="button" className="danger plain" onClick={remove}>
          Delete
        </button>
      )}
      <span className="spacer" />
      <button type="button" onClick={() => open(null)}>
        Cancel
      </button>
      <button className="primary">{label}</button>
    </footer>
  );
}

export function usePanels() {
  const [panel, set] = useState("");
  function trigger(label: string, n?: number, key = label) {
    const Glyph = (
      {
        Filter: ListFilter,
        More: Ellipsis,
        New: Plus,
        Period: CalendarDays,
        Compare: Columns2,
        Views: PanelsTopLeft,
      } as Record<string, LucideIcon>
    )[key];
    return (
      <button
        className={label === "New" ? "primary" : ""}
        aria-expanded={panel === key}
        onClick={() => set(panel === key ? "" : key)}
      >
        {Glyph && <Glyph />}
        {label}
        {n ? " (" + n + ")" : ""}
      </button>
    );
  }
  return { panel, trigger, close: () => set("") };
}
export function WorkLinks() {
  const { open } = useApp();
  return (
    <>
      <button onClick={() => open({ type: "library" })}>Subjects</button>
      <button onClick={() => open({ type: "quick" })}>Open timer</button>
    </>
  );
}

export function Measure({ value }: { value: string | number }) {
  return (
    <span className="measure" aria-label={String(value)}>
      {String(value)
        .split(/([hms%])/)
        .map((x, i) =>
          i % 2 ? <em key={i}>{x}</em> : <span key={i + ":" + x}>{x}</span>,
        )}
    </span>
  );
}
