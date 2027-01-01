import { useSyncExternalStore } from "react";

/**
 * The visitor's answer to the analytics question. Kept in localStorage (not a cookie); without an answer nothing is loaded.
 * The bar can be opened again from the footer to change the answer.
 */
export type ConsentChoice = "granted" | "denied";

export const CONSENT_KEY = "premuri.consent.analytics";

interface ConsentState {
  choice: ConsentChoice | null;
  /** The visitor asked for the bar again (footer link). */
  isReopened: boolean;
}

const listeners = new Set<() => void>();

/** The stored answer; null when there is none, when it is not one of the two, or when storage is not available. */
export function readChoice(): ConsentChoice | null {
  try {
    const stored = window.localStorage.getItem(CONSENT_KEY);
    return stored === "granted" || stored === "denied" ? stored : null;
  } catch {
    return null;
  }
}

let state: ConsentState = { choice: typeof window === "undefined" ? null : readChoice(), isReopened: false };

function update(next: ConsentState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

/** Remembers the answer and closes the bar. Where storage is blocked the answer holds for this visit only. */
export function saveChoice(choice: ConsentChoice): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    /* Private mode or blocked storage: the answer lives in memory until the page is closed. */
  }
  update({ choice, isReopened: false });
}

export const reopenConsent = (): void => update({ ...state, isReopened: true });

export const getConsent = (): ConsentState => state;

export function subscribeConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useConsent = (): ConsentState => useSyncExternalStore(subscribeConsent, getConsent, getConsent);

/** For tests: forget the answer held in memory and read storage again. */
export const resetConsentForTests = (): void => update({ choice: readChoice(), isReopened: false });
