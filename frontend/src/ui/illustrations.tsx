import { useId } from "react";

/*
 * Own placeholder illustrations in the style of the brief (gel, gloss), until the owner's drawings arrive
 * (src/assets/art/). Decorative: the text next to them says what they mean.
 */

/** «Under construction»: a glossy bubble with a striped road barrier in front of it. */
export function UnderConstruction({ className }: { className?: string | undefined }) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}b`} cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#bfe8ff" stopOpacity="0.55" />
          <stop offset="0.8" stopColor="#4fc3f7" stopOpacity="0.35" />
          <stop offset="1" stopColor="#1e88e5" stopOpacity="0.7" />
        </radialGradient>
        <pattern id={`${id}s`} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="16" height="16" fill="#ffd54f" />
          <rect width="8" height="16" fill="#2b2b2b" />
        </pattern>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="52" r="44" fill={`url(#${id}b)`} stroke="#7fc8f5" strokeWidth="1.5" />
      <ellipse cx="46" cy="30" rx="16" ry="9" fill="#fff" opacity="0.6" />
      <rect x="22" y="70" width="6" height="40" rx="2" fill="#6b7b88" />
      <rect x="92" y="70" width="6" height="40" rx="2" fill="#6b7b88" />
      <rect x="12" y="66" width="96" height="22" rx="6" fill={`url(#${id}s)`} stroke="#2b2b2b" strokeWidth="2" />
      <rect x="14" y="68" width="92" height="9" rx="4" fill={`url(#${id}h)`} />
    </svg>
  );
}

/** An error: a red gel bubble with an exclamation mark. */
export function ErrorBubble({ className }: { className?: string | undefined }) {
  const id = useId();
  return (
    <svg className={className} viewBox="0 0 72 72" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff9a8f" />
          <stop offset="0.55" stopColor="#d0291f" />
          <stop offset="1" stopColor="#8f1209" />
        </linearGradient>
      </defs>
      <circle cx="36" cy="36" r="32" fill={`url(#${id}g)`} stroke="#7a0f08" strokeWidth="1.5" />
      <ellipse cx="36" cy="20" rx="22" ry="11" fill="#fff" opacity="0.45" />
      <rect x="32" y="16" width="8" height="26" rx="4" fill="#fff" />
      <circle cx="36" cy="52" r="5" fill="#fff" />
    </svg>
  );
}
