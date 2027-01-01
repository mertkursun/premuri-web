import { useCallback, type AnchorHTMLAttributes, type MouseEvent, type Ref } from "react";
import { localizedPath } from "../seo/routes";
import { navigate, useSiteLang } from "./history";

/** A link inside the site. It stays in the language of the page it is on: `/privacy` leads to `/en/privacy` from an English page. */
export function Link({ to: target, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; ref?: Ref<HTMLAnchorElement> }) {
  const to = localizedPath(target, useSiteLang());
  const handle = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      onClick?.(event);
      const isModified = event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0;
      if (event.defaultPrevented || isModified) return;
      event.preventDefault();
      navigate(to);
    },
    [onClick, to],
  );
  return <a href={to} onClick={handle} {...rest} />;
}
