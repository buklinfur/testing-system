/**
 * The owner's drawings (README.md here: formats and how to add one). Each entry is a URL of a file in this folder, or
 * null — then the interface shows its own placeholder in the style of the brief. Adding a drawing is one line: an
 * import and its name in place of null, e.g.
 *   import empty from "./empty.webp";   …   empty,
 */
export interface Art {
  /** The sky of the page behind everything: light and dark theme (over the CSS sky; the bubbles stay on top). */
  skyLight: string | null;
  skyDark: string | null;
  /** «Nothing here yet». */
  empty: string | null;
  /** «Something went wrong». */
  error: string | null;
}

export const ART: Art = {
  skyLight: null,
  skyDark: null,
  empty: null,
  error: null,
};
