import { useEffect } from "react";
import { useSearchParams } from "react-router";

import "./kit-fonts.css";
import "./kit.css";
import { KitSheet } from "./KitSheet.tsx";

/**
 * /dev/kit (dev server only): sketches of the shell, 2-3 variants of each element side by side, for the owner to choose
 * (D-107). The top page holds the switches and shows the sheet in frames: a frame is a real viewport, so a 375 px frame
 * triggers the phone media queries, which a narrow div would not. The settings live in the address, a reload keeps them.
 */

type Opt = readonly [value: string, label: string];

const THEMES: readonly Opt[] = [["light", "светлая"], ["dark", "тёмная"], ["both", "обе рядом"]];
const WIDTHS: readonly Opt[] = [["wide", "широкий"], ["phone", "375 px"], ["both", "оба"]];
const GLASS: readonly Opt[] = [["on", "со стеклом"], ["off", "без стекла"]];

const DEFAULTS: Readonly<Record<string, string>> = {
  theme: "both",
  width: "both",
  glass: "on",
};

function pick(params: URLSearchParams, key: string, options: readonly Opt[]): string {
  const value = params.get(key);
  return options.some(([v]) => v === value) && value !== null ? value : (DEFAULTS[key] ?? "");
}

export function KitPage() {
  const [params] = useSearchParams();
  return params.get("frame") === "1" ? <Frame params={params} /> : <Controls />;
}

/** Inside a frame: the sheet with one theme and the settings put on <html>, where the CSS reads them. */
function Frame({ params }: { params: URLSearchParams }) {
  const theme = params.get("theme") === "dark" ? "dark" : "light";
  const glass = pick(params, "glass", GLASS);
  const phone = params.get("w") === "phone";
  useEffect(() => {
    const root = document.documentElement;
    Object.assign(root.dataset, { theme, glass });
    root.classList.add("kit-root");
    // every animation stops on a hidden tab (brief §7)
    const onVisibility = () => {
      root.toggleAttribute("data-hidden", document.visibilityState === "hidden");
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [theme, glass]);
  useEffect(() => {
    document.title = "Solvr — эскизы";
  }, []);
  return <KitSheet phone={phone} />;
}

function Controls() {
  const [params, setParams] = useSearchParams();
  const state = {
    theme: pick(params, "theme", THEMES),
    width: pick(params, "width", WIDTHS),
    glass: pick(params, "glass", GLASS),
  };
  useEffect(() => {
    document.title = "Solvr — эскизы";
    document.documentElement.classList.remove("kit-root");
  }, []);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };

  const themes = state.theme === "both" ? ["light", "dark"] : [state.theme];
  const widths = state.width === "both" ? ["wide", "phone"] : [state.width];
  // a row per theme: [wide][375], so a wide frame keeps its width (it wraps instead of shrinking under 768 px)
  const frames = themes.flatMap((t) => widths.map((w) => ({ w, t })));

  const src = (w: string, t: string) => {
    const q = new URLSearchParams({
      frame: "1",
      theme: t,
      w,
      glass: state.glass,
    });
    return `/dev/kit?${q.toString()}`;
  };

  return (
    <div className="kit-controls">
      <header className="kit-toolbar">
        <strong>Solvr · эскизы 5.1b (выбрано, D-110)</strong>
        <Switch label="Тема" value={state.theme} options={THEMES} onChange={(v) => { set("theme", v); }} />
        <Switch label="Ширина" value={state.width} options={WIDTHS} onChange={(v) => { set("width", v); }} />
        <Switch label="Стекло" value={state.glass} options={GLASS} onChange={(v) => { set("glass", v); }} />
      </header>
      <div className="kit-frames">
        {frames.map(({ w, t }) => (
          <iframe
            key={`${w}-${t}`}
            className={w === "phone" ? "kit-frame kit-frame--phone" : "kit-frame"}
            title={`${w === "phone" ? "375 px" : "широкий"}, ${t === "dark" ? "тёмная" : "светлая"}`}
            src={src(w, t)}
          />
        ))}
      </div>
    </div>
  );
}

function Switch(props: { label: string; value: string; options: readonly Opt[]; onChange: (v: string) => void }) {
  return (
    <fieldset className="kit-switch">
      <legend>{props.label}</legend>
      {props.options.map(([value, text]) => (
        <label key={value}>
          <input
            type="radio"
            name={props.label}
            checked={props.value === value}
            onChange={() => {
              props.onChange(value);
            }}
          />
          {text}
        </label>
      ))}
    </fieldset>
  );
}
