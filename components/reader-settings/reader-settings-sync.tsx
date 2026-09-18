"use client";

import { useEffect } from "react";
import {
  applyAccountReaderSettings,
  getReaderSettings,
  onLocalReaderSettingsChange,
} from "@/lib/reader-settings/store";
import type { ReaderSettings } from "@/lib/reader-settings/schema";

const SAVE_DELAY_MS = 600;

function save(settings: ReaderSettings) {
  return fetch("/api/me/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
    keepalive: true,
  }).catch(() => {
    // Offline or signed out meanwhile: the device copy in localStorage still applies.
  });
}

/**
 * Mounted only for signed-in readers. On sign-in the account's saved settings
 * win; if the account has none yet, this device's settings become the
 * account's. Afterwards every change here is saved to the account.
 */
export function ReaderSettingsSync() {
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    fetch("/api/me/settings")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { settings: ReaderSettings | null } | null) => {
        if (cancelled || !data) return;
        if (data.settings) applyAccountReaderSettings(data.settings);
        else save(getReaderSettings());
      })
      .catch(() => {});

    const unsubscribe = onLocalReaderSettingsChange((settings) => {
      clearTimeout(timer);
      timer = setTimeout(() => save(settings), SAVE_DELAY_MS);
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  return null;
}
