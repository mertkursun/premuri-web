import { useLayoutEffect } from "react";

/** A lazily loaded page arrives after the router has looked for the address's anchor; the page brings it into view itself, once. */
export function useAnchorOnMount(): void {
  useLayoutEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
}
