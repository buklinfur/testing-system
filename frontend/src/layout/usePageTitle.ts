import { useEffect } from "react";

import { pageTitle } from "../app-info.ts";

/** «Solvr — <page>» in the tab while the page is shown. */
export function usePageTitle(page?: string): void {
  useEffect(() => {
    document.title = pageTitle(page);
  }, [page]);
}
