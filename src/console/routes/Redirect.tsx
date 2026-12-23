import { useEffect, type AnchorHTMLAttributes } from "react";
import { goTo, onLinkClick } from "./location";

/** Replaces the address after the render (no history entry); renders nothing. */
export function Redirect({ to }: { to: string }) {
  useEffect(() => goTo(to, { replace: true }), [to]);
  return null;
}

/** An in-console link: a real `<a href>` that navigates without a reload. */
export function ConsoleLink({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a
      href={to}
      onClick={(event) => {
        onClick?.(event);
        onLinkClick(event, to);
      }}
      {...rest}
    />
  );
}
