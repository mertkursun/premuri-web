import { useCallback, useRef, type RefObject } from "react";

/** After a refused submit, focus goes to the first invalid field (WCAG 3.3.1); call it once the errors are set. */
export function useFocusFirstError(): { formRef: RefObject<HTMLFormElement | null>; focusFirstError: () => void } {
  const formRef = useRef<HTMLFormElement>(null);
  const focusFirstError = useCallback(() => {
    window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }, []);
  return { formRef, focusFirstError };
}
