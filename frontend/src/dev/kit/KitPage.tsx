import { useEffect } from "react";
import { useSearchParams } from "react-router";

import "./kit.css";
import { KitSheet } from "./KitSheet.tsx";

/**
 * /dev/kit (dev server only): every element of the interface on the real components, inside the real shell. The top
 * page holds the switches and shows the sheet in frames: a frame is a real viewport, so a 375 px frame triggers the
 * phone layout, which a narrow div would not. The settings live in the address, a reload keeps them.
 */

type Opt = readonly [value: string, label: string];

const THEMES: readonly Opt[] = [["light", "светлая"], ["dark", "тёмная"], ["both", "обе рядом"]];
const WIDTHS: readonly Opt[] = [["wide", "широкий"], ["phone", "375 px"], ["both", "оба"]];

function pick(params: URLSearchParams, key: string, options: readonly Opt[]): string {
  const value = params.get(key);
  return value !== null && options.some(([v]) => v === value) ? value : "both";
}

export function KitPage() {
  const [params] = useSearchParams();
  return params.get("frame") === "1" ? <Frame theme={params.get("theme") === "dark" ? "dark" : "light"} /> : <Controls />;
}

/** Inside a frame: the sheet with one theme, put on <html> the same way as the user's choice (D-111). */
function Frame({ theme }: { theme: "light" | "dark" }) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.title = "Solvr — образцы";
  }, [theme]);
  return <KitSheet />;
}

function Controls() {
  const [params, setParams] = useSearchParams();
  const theme = pick(params, "theme", THEMES);
  const width = pick(params, "width", WIDTHS);
  useEffect(() => {
    document.title = "Solvr — образцы";
  }, []);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };

  const themes = theme === "both" ? ["light", "dark"] : [theme];
  const widths = width === "both" ? ["wide", "phone"] : [width];
  // a row per theme: [wide][375], so a wide frame keeps its width (it wraps instead of shrinking under 768 px)
  const frames = themes.flatMap((t) => widths.map((w) => ({ w, t })));

  return (
    <div className="kit-controls">
      <header className="kit-toolbar">
        <strong>Solvr · образцы (этап 4.2)</strong>
        <Switch label="Тема" value={theme} options={THEMES} onChange={(v) => { set("theme", v); }} />
        <Switch label="Ширина" value={width} options={WIDTHS} onChange={(v) => { set("width", v); }} />
        <span>Переключатель темы в шапке рамки меняет и сохранённый выбор (localStorage).</span>
      </header>
      <div className="kit-frames">
        {frames.map(({ w, t }) => (
          <iframe
            key={`${w}-${t}`}
            className={w === "phone" ? "kit-frame kit-frame--phone" : "kit-frame"}
            title={`${w === "phone" ? "375 px" : "широкий"}, ${t === "dark" ? "тёмная" : "светлая"}`}
            src={`/dev/kit?frame=1&theme=${t}`}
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
