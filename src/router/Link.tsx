import { useCallback, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { navigate } from "./history";

export function Link({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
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
