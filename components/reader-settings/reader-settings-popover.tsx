import Link from "next/link";
import { ReaderSettingsPanel } from "./reader-settings-panel";

const POPOVER_ID = "reader-settings";

/**
 * Header control. Uses the native popover attribute: open/close, Escape and
 * light-dismiss work without any JavaScript of our own.
 */
export function ReaderSettingsPopover() {
  return (
    <>
      <button
        type="button"
        popoverTarget={POPOVER_ID}
        className="flex h-9 items-center gap-2 rounded-md border border-rule px-3 text-muted transition-colors hover:border-muted hover:text-ink"
      >
        <span aria-hidden className="font-display text-lg leading-none">
          Aa
        </span>
        <span className="sr-only sm:not-sr-only">Display</span>
      </button>
      <div
        id={POPOVER_ID}
        popover="auto"
        aria-label="Reading settings"
        className="fixed inset-auto top-16 right-4 left-4 m-0 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-lg border border-rule bg-bg p-5 text-ink shadow-[0_12px_40px_-12px_rgb(0_0_0/0.35)] sm:left-auto sm:w-[23rem]"
      >
        <ReaderSettingsPanel />
        <p className="mt-5 border-t border-rule pt-4 text-xs text-muted">
          Saved on this device.{" "}
          <Link href="/settings" className="underline underline-offset-4 hover:text-accent">
            All reading settings
          </Link>
        </p>
      </div>
    </>
  );
}
