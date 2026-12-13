import { useId, type ReactNode } from "react";

/**
 * Sketch of the own icon set (brief §1): slightly volumetric — a vertical gradient, a dark rim and a white highlight
 * in the upper half. 32×32, drawn here, no outside artwork. Decorative: the label next to the icon carries the meaning.
 */

export type Tone = "blue" | "green" | "orange" | "violet" | "silver" | "white";

const TONES: Record<Tone, readonly [light: string, base: string, rim: string]> = {
  blue: ["#9fdcff", "#1e88e5", "#0b4f9c"],
  green: ["#c5f59a", "#4caf2a", "#2a6b14"],
  orange: ["#ffe0a3", "#ff9a1f", "#a85400"],
  violet: ["#e2c8ff", "#8e5ae0", "#4f2a92"],
  silver: ["#ffffff", "#b9c6d2", "#5c6e7e"],
  white: ["#ffffff", "#e9f4ff", "#7fb2dd"],
};

function Icon({ tone, children }: { tone: Tone; children: (fill: string, rim: string) => ReactNode }) {
  const id = useId();
  const [light, base, rim] = TONES[tone];
  return (
    <svg className="kit-icon" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={base} />
          <stop offset="1" stopColor={rim} />
        </linearGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {children(`url(#${id}g)`, rim)}
      <ellipse cx="16" cy="9" rx="9" ry="4" fill={`url(#${id}h)`} opacity="0.7" />
    </svg>
  );
}

export function IconContests({ tone = "orange" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <g stroke={rim} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M5 7h4v3a3 3 0 0 1-4-3zM27 7h-4v3a3 3 0 0 0 4-3z" fill={fill} />
          <path d="M9 5h14v6a7 7 0 0 1-14 0z" fill={fill} />
          <rect x="14.2" y="17.5" width="3.6" height="5" fill={fill} />
          <rect x="9.5" y="22.5" width="13" height="5" rx="1.6" fill={fill} />
        </g>
      )}
    </Icon>
  );
}

export function IconFeed({ tone = "blue" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <g stroke={rim} strokeWidth="1.4" strokeLinejoin="round">
          <rect x="8" y="4" width="19" height="21" rx="3" fill={fill} opacity="0.65" />
          <rect x="5" y="7" width="19" height="21" rx="3" fill={fill} />
          <path d="M9 13h11M9 17h11M9 21h7" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </Icon>
  );
}

export function IconWorks({ tone = "green" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <g stroke={rim} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M3 9a3 3 0 0 1 3-3h6l3 3h11a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill={fill} />
          <path d="M11 18l3.5 3.5L21 15" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}
    </Icon>
  );
}

export function IconMaterials({ tone = "violet" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <g stroke={rim} strokeWidth="1.4" strokeLinejoin="round">
          <path d="M16 8c-3-2-7-2.5-11-2v19c4-.5 8 0 11 2z" fill={fill} />
          <path d="M16 8c3-2 7-2.5 11-2v19c-4-.5-8 0-11 2z" fill={fill} />
          <path d="M16 8v19" fill="none" />
        </g>
      )}
    </Icon>
  );
}

export function IconProfile({ tone = "blue" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <g stroke={rim} strokeWidth="1.4" strokeLinejoin="round">
          <circle cx="16" cy="11" r="6" fill={fill} />
          <path d="M5 28a11 9 0 0 1 22 0z" fill={fill} />
        </g>
      )}
    </Icon>
  );
}

export function IconSun({ tone = "orange" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <g stroke={rim} strokeWidth="1.4" strokeLinecap="round">
          <path d="M16 2v4M16 26v4M2 16h4M26 16h4M6 6l3 3M23 23l3 3M26 6l-3 3M9 23l-3 3" />
          <circle cx="16" cy="16" r="7" fill={fill} />
        </g>
      )}
    </Icon>
  );
}

export function IconMoon({ tone = "violet" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <path
          d="M21 4a12 12 0 1 0 7 17A10 10 0 0 1 21 4z"
          fill={fill}
          stroke={rim}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}
    </Icon>
  );
}

/** «As in the system»: a half-lit disc. */
export function IconAuto({ tone = "silver" }: { tone?: Tone }) {
  return (
    <Icon tone={tone}>
      {(fill, rim) => (
        <g stroke={rim} strokeWidth="1.4">
          <circle cx="16" cy="16" r="11" fill={fill} />
          <path d="M16 5a11 11 0 0 1 0 22z" fill={rim} opacity="0.75" />
        </g>
      )}
    </Icon>
  );
}

export const NAV = [
  { label: "Контесты", Icon: IconContests },
  { label: "Лента", Icon: IconFeed },
  { label: "Мои работы", Icon: IconWorks },
  { label: "Материалы", Icon: IconMaterials },
  { label: "Профиль", Icon: IconProfile },
] as const;
