/** The name of the site (D-110): one source for the header, the tab title and the manifest. */
export const APP_TITLE = "Solvr";

/** The tab title of a page: «Solvr — <page>», or just the name. */
export function pageTitle(page?: string): string {
  return page === undefined || page === "" ? APP_TITLE : `${APP_TITLE} — ${page}`;
}
