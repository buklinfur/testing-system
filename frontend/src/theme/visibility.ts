/** A hidden tab pauses every animation (styles/motion.css reads data-hidden on <html>; STYLE_BRIEF.md §7). */
export function watchVisibility(doc: Document = document): () => void {
  const update = () => {
    doc.documentElement.toggleAttribute("data-hidden", doc.visibilityState === "hidden");
  };
  update();
  doc.addEventListener("visibilitychange", update);
  return () => {
    doc.removeEventListener("visibilitychange", update);
  };
}
