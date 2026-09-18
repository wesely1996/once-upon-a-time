"use client";

import { useSyncExternalStore } from "react";
import { applyReaderSettings, sanitizeReaderSettings } from "./dom";
import { READER_SETTINGS_STORAGE_KEY } from "./options";
import { defaultReaderSettings, type ReaderSettings } from "./schema";

/**
 * Client-side reader settings: localStorage-backed, synced across tabs and
 * with the device colour scheme. Phase 3 adds a server sync for signed-in
 * readers on top of this; the UI keeps using the same hook.
 */

const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();
let current: ReaderSettings | null = null;

function readStored(): ReaderSettings {
  try {
    return sanitizeReaderSettings(JSON.parse(localStorage.getItem(READER_SETTINGS_STORAGE_KEY) ?? "{}"));
  } catch {
    return defaultReaderSettings;
  }
}

function prefersDark() {
  return window.matchMedia(DARK_QUERY).matches;
}

function commit(next: ReaderSettings, persist: boolean) {
  current = next;
  if (persist) {
    try {
      localStorage.setItem(READER_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Private mode or storage disabled: settings still apply for this visit.
    }
  }
  applyReaderSettings(document.documentElement, next, prefersDark());
  listeners.forEach((listener) => listener());
}

function getSnapshot(): ReaderSettings {
  return (current ??= readStored());
}

function getServerSnapshot(): ReaderSettings {
  return defaultReaderSettings;
}

function onStorage(event: StorageEvent) {
  if (event.key === READER_SETTINGS_STORAGE_KEY) commit(readStored(), false);
}

function onSchemeChange() {
  commit(getSnapshot(), false);
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener("storage", onStorage);
    window.matchMedia(DARK_QUERY).addEventListener("change", onSchemeChange);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
      window.matchMedia(DARK_QUERY).removeEventListener("change", onSchemeChange);
    }
  };
}

export function updateReaderSettings(patch: Partial<Omit<ReaderSettings, "version">>) {
  commit(sanitizeReaderSettings({ ...getSnapshot(), ...patch }), true);
}

export function resetReaderSettings() {
  commit(defaultReaderSettings, true);
}

export function useReaderSettings(): ReaderSettings {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const noopSubscribe = () => () => {};

/** False during server rendering and hydration, true once the client has taken over. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}
